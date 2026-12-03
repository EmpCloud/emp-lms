# LMS Phase 0 Baseline

Date: 2026-12-02
Scope: `emp-lms` product, architecture, security, quality, and release readiness

## Outcome

Phase 0 establishes what exists, who it serves, how pages map to APIs and permissions, and which work must be completed before production rollout. The current release recommendation is **NO-GO** until the P0 backlog is closed.

## Engineering baseline

| Area | Result | Release impact |
| --- | --- | --- |
| Production build | Passes for shared, server, and client packages | Buildable |
| Client bundle | Main chunk is 1,053.89 kB (311.31 kB gzip) | Performance remediation required |
| Server tests | 752 passed, 67 failed, 80 skipped; 899 total | Blocking |
| Frontend tests | No client test files detected | Blocking for critical journeys |
| Lint | Cannot run because ESLint is unavailable in the workspace | Blocking |
| CI/CD | Deployment workflow exists; quality gates are absent | Blocking |
| Security | Existing audit records 2 critical and 6 high findings; critical paths remain observable in source | Blocking |
| Localization | Nine locale catalogs are present | Requires journey-level verification |
| Browser support data | `caniuse-lite` is nine months old | Maintenance item |

The server failures are concentrated in quiz, SCORM, ILT, analytics, compliance, marketplace, gamification, category, and coverage suites. Two suites also fail because their MySQL test credentials are not usable in the current environment. Several failures appear after tenant/ownership checks were strengthened without updating mocks; these still need resolution because a red suite cannot distinguish expected test drift from regressions.

## Architecture snapshot

- Monorepo packages: shared contracts, Express/TypeScript server, React/Vite client.
- Data: MySQL/Knex with Redis and BullMQ for asynchronous work.
- Auth: JWT/SSO integration with organization-scoped LMS data.
- Product surfaces: 36 page files, 20 API route modules, and 31 database tables.
- Core domains: courses, enrollment, quizzes, SCORM, paths, certifications, compliance, ILT, analytics, marketplace, discussions, ratings, gamification, recommendations, settings, and users.

## Phase 0 exit criteria

- [x] Inventory product capabilities and maturity.
- [x] Define primary personas and critical journeys.
- [x] Map page groups to APIs and authorization expectations.
- [x] Record build, test, lint, CI, security, and performance baselines.
- [x] Produce a prioritized backlog with measurable exit criteria.
- [ ] Product owner confirms Phase 1 scope and accountable owners.

See:

- [Capability matrix](./capability-matrix.md)
- [Personas and journeys](./personas-and-journeys.md)
- [Page/API/permission map](./page-api-permission-map.md)
- [Prioritized backlog](./prioritized-backlog.md)
