# Capability Matrix

Status meanings: **Ready** = implemented with sufficient baseline evidence; **At risk** = implemented but quality/security gaps exist; **Partial** = incomplete or not consistently exposed; **Unverified** = claimed but lacks adequate acceptance evidence.

| Capability | Current state | Evidence/gap | Target acceptance |
| --- | --- | --- | --- |
| Course catalog and authoring | At risk | Pages and APIs exist; no frontend automation | Author, publish, browse, enroll, and archive journeys pass E2E tests |
| Learning runtime and progress | At risk | Runtime exists; ownership and resume behavior need journey tests | Resume, completion, and progress are accurate across devices |
| Quizzes and assessments | At risk | Feature is broad; 36 service tests fail | Question lifecycle, attempts, scoring, retakes, and tenant isolation are green |
| SCORM | At risk | Player and API exist; 10 tests fail and completion trust needs hardening | Server validates ownership and authoritative completion rules |
| Learning paths | At risk | UI/API available | Prerequisites, ordered progression, completion, and reporting are verified |
| Certifications | At risk | Issue/download/revoke surfaces exist | Expiry, renewal, revocation, and tenant isolation are verified |
| Compliance learning | At risk | Assignment/submission workflows exist; test failures remain | Assignment, evidence, approval, reminders, overdue escalation, and audit export pass |
| Instructor-led training | At risk | Sessions/registration/attendance exist; 6 tests fail | Capacity, waitlist, attendance, reminders, and timezone handling pass |
| Users and bulk enrollment | At risk | Admin pages/APIs exist | Idempotent bulk operations, validation, RBAC, and audit history pass |
| Analytics and exports | Partial | Analytics exists; failures and CSV formula-injection risk remain | Reconciled metrics, filters, exports, and permissions pass against seeded fixtures |
| Marketplace/imports | At risk | Browse/import UI exists; one suite fails | Preview, import, duplicate handling, provenance, and admin authorization pass |
| Discussions and ratings | At risk | Implemented | Moderation, reporting, abuse controls, ownership, and accessibility are verified |
| Gamification/leaderboard | At risk | Implemented; test failure remains | Rules, points ledger, correction, privacy, and opt-out are verified |
| Recommendations | Unverified | Optional recommendation service exists | Consent, explainability, fallback, relevance, and privacy requirements are defined |
| Notifications | Unverified | Notification/email infrastructure exists | Delivery, retry, preferences, templates, localization, and observability are verified |
| Settings and administration | At risk | UI/API exist; authorization boundary requires audit | Server-side admin enforcement and complete audit trail pass integration tests |
| Localization | Partial | Nine catalogs exist | No raw keys, mixed-language screens, overflow, or broken date/number formatting |
| Accessibility | Unverified | No automated accessibility gate found | WCAG 2.2 AA checks and keyboard/screen-reader critical journeys pass |
| PWA/offline behavior | Unverified | README claims PWA support | Supported offline states, cache policy, update flow, and failure behavior are documented |
| Extended enterprise | Partial | Service/domain references exist; no clear first-class client journey | Tenant/partner administration and reporting scope is explicitly accepted or removed |

## Product gaps worth prioritizing after stabilization

1. Skills taxonomy, role-skill mapping, and gap-driven learning recommendations.
2. Manager learning plans with team readiness and overdue-risk views.
3. Evidence-based compliance with immutable audit exports and policy acknowledgements.
4. Content lifecycle governance: review owners, expiry dates, versioning, and approvals.
5. Learning effectiveness: pre/post assessment, behavior follow-up, and business outcome correlation.
6. Mobile-first learner journeys, calendar integrations, and accessible microlearning.
