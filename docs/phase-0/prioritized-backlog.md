# Prioritized Improvement Backlog

## P0 — release blockers

| Item | Accountable role | Exit criterion |
| --- | --- | --- |
| Fix auth trust boundary | Backend/security | EmpCloud token is cryptographically verified; no unverified decode path; secure production configuration is mandatory |
| Remove unsafe defaults/bypasses | Backend/security | No default JWT secret, production rate-limit bypass, or query-string bearer token |
| Enforce tenant and ownership boundaries | Backend | Permission matrix integration suite passes, including quiz reorder, SCORM, settings, analytics, and admin mutations |
| Restore server test baseline | Backend/QA | Zero unexpected failures; database suites use an isolated documented test environment |
| Establish frontend test harness | Frontend/QA | Auth, catalog, enrollment, runtime, quiz, SCORM, compliance, ILT, and admin smoke journeys run in CI |
| Restore linting | Frontend/platform | ESLint dependency/config is installed and root lint passes reproducibly |
| Add CI quality gates | Platform | PR checks require install lockfile integrity, lint, typecheck/build, unit/integration tests, and dependency/security scan |
| Harden exports | Backend/security | Spreadsheet formula injection is neutralized and covered by tests |
| Define release rollback | Platform/product | Versioned deployment, health check, migration safety, rollback steps, and release owner are documented and rehearsed |

## P1 — reliability, usability, and operability

| Item | Exit criterion |
| --- | --- |
| Performance budget and code splitting | Main entry chunk meets an agreed budget; heavy charts/forms load on demand; Core Web Vitals are recorded |
| Observability | Request correlation, tenant-safe structured logs, queue metrics, error tracking, dashboards, and alerts exist |
| Accessibility | WCAG 2.2 AA automated checks plus keyboard and screen-reader critical-journey tests pass |
| Localization QA | All nine locales pass missing-key, interpolation, overflow, date/number, and critical-journey checks |
| Analytics reconciliation | Metric dictionary exists and fixtures reconcile UI, API, and exports |
| Notification reliability | Preference, retry, dead-letter, localization, and delivery-status behavior are observable |
| Backup and recovery | RPO/RTO are approved and a restore test succeeds |

## P2 — client value

1. Skills taxonomy and role-based learning plans.
2. Manager readiness and compliance-risk dashboard.
3. Content review/expiry/version approval workflow.
4. Calendar integrations and instructor resource scheduling.
5. Learning effectiveness and outcome analytics.
6. External audience/partner training with delegated tenant administration.
7. Recommendation explainability, consent, feedback, and human override.

## Recommended Phase 1 sequence

1. Freeze nonessential feature work and assign P0 owners.
2. Repair test/lint infrastructure so every later change has a trustworthy signal.
3. Fix authentication, configuration, tenant isolation, ownership, and export security.
4. Add permission-matrix integration tests and frontend critical-path smoke tests.
5. Introduce CI gates, isolated test data, release health checks, and rollback evidence.
6. Run a security regression and release-readiness review before starting P1 enhancements.
