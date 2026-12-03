# Page, API, and Permission Map

The client currently relies heavily on authenticated routing and page-level behavior. The server must remain the authoritative permission boundary; hiding controls is not authorization.

| Page group | Main API domains | Expected access | Phase 1 verification |
| --- | --- | --- | --- |
| Dashboard | analytics, enrollments, certifications, gamification | Learner sees self; manager sees scoped team; admin sees organization | Scope every metric and drill-down |
| Courses/catalog/detail | courses, categories, ratings, discussions | Authenticated browse; admin/instructor mutations | Publish/archive permissions and content ownership |
| Course authoring/builder | courses, modules, lessons, quizzes, video | Admin/instructor with delegated scope | Organization, role, ownership, and audit tests |
| Learning runtime | enrollments, progress, video, quiz, SCORM | Enrolled learner or authorized admin preview | Enrollment ownership and authoritative completion |
| My Learning | enrollments | Current learner only | Prevent cross-user identifiers and enumeration |
| Learning paths | learning paths, enrollment/progress | Learner read; admin/instructor manage | Prerequisites and assigned audience scope |
| Quiz management/attempt | quizzes, attempts | Admin/instructor manage; assigned learner attempts | Tenant-safe reorder, attempt ownership, retake rules |
| SCORM player | SCORM packages/runtime | Enrolled learner | Package ownership, runtime validation, completion trust |
| Certifications | certifications | Learner self; admin issue/revoke | Tenant isolation, expiry, renewal, immutable history |
| Compliance | compliance assignments/submissions | Learner self; compliance/admin organization scope | Evidence access, approvals, escalation, export scope |
| ILT | ILT sessions/registration/attendance | Learner register; instructor/admin manage | Capacity race conditions, roster scope, timezone |
| Users/bulk enrollment | users, enrollments | Admin only | Server RBAC, preview, idempotency, audit |
| Analytics | analytics/exports | Manager scoped team; admin organization | Metric reconciliation and CSV hardening |
| Marketplace | marketplace, course import | Authenticated browse; admin imports | Provenance, duplicate handling, import authorization |
| Discussions | discussions | Authenticated/enrolled learner; moderators/admin | Edit/delete ownership, moderation, abuse controls |
| Leaderboard | gamification | Authenticated; privacy policy applies | Org scope, opt-out, correction ledger |
| Settings | settings, categories, preferences | Admin for organization settings; learner only for personal preferences | Split personal/admin APIs and enforce server roles |

## Permission test standard

For each mutation and sensitive read, integration tests must cover:

1. unauthenticated request;
2. authenticated but wrong role;
3. correct role in the wrong organization;
4. correct organization but outside delegated scope;
5. valid authorized request;
6. audit event and sensitive-field redaction.
