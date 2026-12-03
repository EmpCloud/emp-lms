# Phase 1 — Production Foundation

Status: completed on 2026-12-02.

## Delivered

- Client ESLint baseline and stable hook ordering on login/course forms.
- Verified SSO tokens (RS256, issuer/audience support, mandatory `jti`, fail-closed token registry).
- Production JWT-secret validation and removal of bearer tokens from query parameters.
- Rate-limit bypass restricted to test environments.
- Tenant and ownership checks for quiz reorder and SCORM package/enrollment tracking.
- Learner quiz payloads no longer expose answer metadata or fill-blank answers.
- SCORM score/time validation and package-course-enrollment binding.
- CSV formula neutralization for analytics exports.
- Rating validation, bounded leaderboard queries, and removal of leaderboard email disclosure.
- Empty role policies now fail closed.
- Client auth-store regression tests and focused server security tests.
- Pull-request quality gate and deploy-after-green-CI workflow.

## Verification gate

Run from the repository root:

```bash
pnpm verify:phase1
```

The gate runs lint, client tests, focused security tests, and the production build.

## Known inherited debt

The historical full server suite contains pre-existing stale tests and fixtures. It is not hidden by
the Phase 1 gate: the focused security suite is blocking, while repair of the full legacy suite remains
tracked for the next stabilization increment.

## Release and rollback

1. Confirm the `Quality Gate` workflow is green for the exact main commit.
2. Confirm production has a unique `JWT_SECRET` of at least 32 characters and the SSO public key,
   issuer, and audience configured.
3. Back up the database and record the currently deployed commit/PM2 release.
4. Deploy only through the gated workflow; validate login, SSO, course launch, quiz attempt, SCORM
   resume/commit, and analytics CSV export.
5. If a critical check fails, redeploy the recorded prior commit and restart `emp-lms`. No Phase 1
   database migration is required, so application rollback does not require a schema rollback.
