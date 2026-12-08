# Operational reliability and capability audit

Reviewed 2026-12-08. This document distinguishes implementation from tested behavior; a green focused CI gate does not certify every LMS workflow.

## Schema and scheduled processing

The three checked-in migrations (`001_initial_schema`, `002_user_preferences`, `003_compliance_enhancement`) use `org_id` for compliance assignments, records, and certificates. The local installed MySQL schema and its migration ledger agree. Production deployment migrations have **not** been inspected; verify the production ledger and columns before rollout. No corrective column migration is required for the checked-in schema.

Workers now enumerate `org_id` and call actual processors rather than logging-only placeholders. BullMQ queue names use hyphens because colons are invalid queue names. Existing deployments must drain or deliberately retire any legacy queue keys; old queued payloads are not migrated automatically.

Compliance processing marks newly overdue records once. The reminder job creates inbox notifications for incomplete records due within seven days and records a 24-hour reminder cooldown. Certificate processing transitions expired active certificates and inserts expiry/upcoming-expiry inbox notifications with deterministic IDs for retry deduplication. Completed compliance records and revoked certificates are not processed. Scheduled jobs retry three times with exponential backoff; failures remain visible in queue state/logs. Redis is required; a running HTTP server alone does not demonstrate functioning background jobs.

The new integration suite creates a uniquely named temporary local MySQL database, applies all three migrations, executes the actual processors through the real adapter, and drops only that database. It covers overdue transitions, reminder creation/cooldown, certificate expiry, upcoming notifications, revoked certificates, and repeated execution. Queue dispatch and error propagation are separately tested with mocked BullMQ. These tests do not verify a live Redis scheduler or SMTP delivery.

```sh
pnpm --filter @emp-lms/server test:jobs:integration
pnpm --filter @emp-lms/server exec vitest run src/jobs/queue.test.ts
```

The integration command requires local MySQL credentials (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`) with permission to create/drop temporary databases. It refuses remote hosts. CI provisions disposable MySQL 8. Scheduled times use the worker host timezone.

Remaining reliability limits: reminders insert the notification before updating the cooldown, so a failure between those operations can duplicate a reminder. Exactly-once notification/email delivery and distributed concurrency protection are not certified. Certificate notification identities include the certificate, type, and expiry date so a changed expiry date can receive a new alert; the full renewal workflow still needs separate validation. Analytics aggregation is not implemented and now fails explicitly rather than reporting a successful no-op.

## Current regression evidence

Fresh local run on 2026-12-08, after job wiring changes:

| Check | Result |
| --- | --- |
| Full default server suite | 915 tests: 763 passed, 72 failed, 80 pending; exit 1 |
| Real MySQL job integration | 3 passed |
| Queue dispatch/error propagation | 2 passed (also included in server total) |
| Client suite before final token-cache assertion | 34 passed |
| Final service-worker policy suite | 7 passed, including token-safe navigation caching |
| Focused security suite | 76 passed |
| Workspace lint | Passed, existing warnings remain |
| Production build | Passed, bundle-size warnings remain |

Failed server areas: quiz (37 assertions), SCORM (11), coverage-push/final-push (9), ILT (6), categories (4), analytics (2), compliance dashboard (1), gamification (1), marketplace (1). Two additional coverage-push suites fail setup with database access errors; assertions are not executed. Several fixtures predate tenant-scoped signatures and current adapter shapes. These need repair without weakening production authorization checks. The default configuration also excludes `real-db` and the legacy API integration file; its totals are not end-to-end coverage.

CI keeps lint, client tests, focused security tests, and builds as existing checks, adds a required migrated-MySQL job check, and uploads the full server regression JSON in a clearly informational job. That informational job tolerates failure temporarily; it is **not** a dependable full-release signal. Resolve the listed failures and setup dependencies, then remove `continue-on-error` to make full regression blocking. Never restore a static “all tests passing” README badge from historic counts.

## Honest capability list

| Capability | Implemented / verified | Limitation and acceptance work |
| --- | --- | --- |
| Recommendations | Rule-based service using roles, skills, trending and similar courses | No OpenAI-powered recommendation engine. Validate ranking and tenant isolation with representative users. |
| xAPI | Content-type declarations | No complete statement-processing API/LRS implementation. Do not advertise xAPI support until statement validation, storage, auth, retrieval, and interoperability are tested. |
| SCORM | Package upload, iframe player, runtime tracking | Full SCORM 2004 sequencing/interoperability unverified; SCORM unit suite currently fails. Require representative 1.2/2004 packages and suspend/resume, score, completion, and sequencing checks before claiming conformance. |
| Offline / PWA | App shell and same-origin public build assets | No lesson downloads, authenticated API caching, or offline progress synchronization. Learning operations require a connection. Test cold start, update, and offline fallback in a browser before claiming a complete offline experience. |
| Compliance reminders | Real migrated-MySQL inbox creation/cooldown tested | SMTP delivery is separate and unverified here; interrupted writes may duplicate reminders. |
| Certificate expiry | Real migrated-MySQL status transitions and deduplicated inbox alerts tested | Production scheduler, certificate renewal, and SMTP delivery require deployment validation. |

The service worker bypasses every `/api/*` request (including `/api/v1/*`), uploads, non-GET requests, and external origins. Activation purges previous LMS API caches without deleting another application's caches. Navigation responses use a fixed shell cache key to avoid retaining SSO query tokens. No private learning responses are intentionally cached by this worker.

## Rollout checks

Verify production migration history/columns without changing them, confirm Redis availability and worker timezone, and observe one scheduled reminder and certificate-expiry execution in staging. Confirm inbox delivery, failure/retry visibility, and legacy queue retirement. SMTP delivery, SCORM conformance, offline synchronization, and xAPI are separate acceptance tracks, not outcomes of this patch.
