# Personas and Critical Journeys

## Personas

| Persona | Primary need | Success signal |
| --- | --- | --- |
| Learner | Find, consume, resume, and complete relevant learning | High completion with low friction and trustworthy progress |
| Line manager | Assign and monitor team development | Clear readiness, risk, and overdue actions |
| Instructor | Run sessions and record attendance | Accurate roster, capacity, communication, and attendance |
| LMS administrator | Govern content, users, enrollment, and reporting | Efficient operations with reliable bulk actions and auditability |
| Compliance owner | Prove mandatory learning and evidence | Reconciled status, escalation, and exportable audit evidence |
| Organization administrator | Control access, configuration, integrations, and cost | Secure tenant isolation and delegated administration |
| External learner/partner | Access scoped training without internal-data exposure | Simple onboarding and strictly limited access |

## Release-critical journeys

### Learner

1. Sign in and see assigned, in-progress, overdue, and recommended learning.
2. Search/filter the catalog and open a course.
3. Enroll or launch an assignment, resume from the last valid position, and complete content.
4. Complete a quiz/SCORM item and receive correct progress, score, and certificate.
5. Register for ILT, receive reminders, attend, and see completion recorded.
6. Change language and complete the same journey without untranslated or clipped UI.

### Manager

1. View team learning status without seeing employees outside the reporting scope.
2. Assign a learning plan and monitor readiness, overdue work, and exceptions.
3. Export a reconciled team report and drill into its source records.

### Administrator and compliance owner

1. Create, review, publish, update, archive, and restore governed content.
2. Bulk-enroll a validated audience with preview, idempotency, and an audit record.
3. Configure compliance rules, evidence, reminders, approvals, and escalation.
4. Issue/revoke certifications and verify renewal/expiry behavior.
5. Produce an organization-scoped audit export whose totals reconcile with source data.

## Cross-cutting acceptance rules

- Every mutation is server-authorized and organization-scoped.
- Destructive or bulk operations require confirmation and produce an audit event.
- Loading, empty, partial, unauthorized, validation, and service-failure states are intentional.
- Dates, durations, numbers, and timezones are consistent between UI, export, and API.
- Critical journeys work by keyboard and expose meaningful accessible names/status updates.
- Metrics have an owner, definition, source, refresh cadence, and reconciliation test.
