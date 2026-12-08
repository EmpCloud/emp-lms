# Learner experience: implementation and evidence

2026-12-08. WCAG 2.2 AA is the target, not a conformance claim. The [W3C recommendation](https://www.w3.org/TR/WCAG22/) defines testable criteria; the [TalentLMS statement](https://www.talentlms.com/accessibility) also distinguishes platform accessibility from author-provided materials.

## Implemented workflows

| Area | Behavior |
| --- | --- |
| Resume | Enrollment-scoped server bookmarks store lesson, native-video position, duration and viewing credit. The runtime loads saved state before mounting the player. Explicit lesson deep links take precedence. Positions save every five seconds, on pause, visibility changes and lesson teardown. Other sessions/devices read the same authenticated server state. |
| Next action | Dashboard and My Learning show continuation, required training and outstanding compliance deadlines before statistics. Actions are queried independently of the visible enrollment page. Completed/dropped enrollments are excluded from continuation. |
| Discovery | Skill, role, language, category, difficulty and maximum-duration filters reach server queries. Filters persist in the URL; errors retain them and offer retry. Learners receive published courses only. Course authors manage skills, roles and language in course metadata. Skill/role filters match stored values without case sensitivity. Unknown durations are excluded from duration filters. |
| My Learning | Server pagination/search/status filters replace filtering a truncated first page. Summary totals are computed across the learner's enrollments, independently of pagination. |
| Accessible video | Authors upload WebVTT captions (up to 90 KB), choose the caption language, and add plain-text transcripts in the course builder. Native video exposes captions and native keyboard controls; transcripts use an expandable text section. Missing captions are disclosed. No automatic transcription is claimed. |
| Protected media | Enrolled users obtain short-lived grants for their lesson files. Video range requests, PDFs and captions are served without making upload directories public. Media grants use a separate derived signing key and cannot authenticate ordinary APIs. Enrollment/tenant bindings are rechecked on requests. Responses use no-store; access logs omit query strings. |
| Errors | Runtime, media, action cards, discovery and save failures show next steps and retry controls. Missing/unsupported content cannot be manually marked complete. |

### Completion contract

- Native video: at least 90% accumulated viewing credit, followed by an explicit completion action. Seeking alone does not satisfy the rule. Playback speeds from 0.25x to 2x are accounted for. These client-assisted metrics are not proctoring or proof of attention.
- Documents, text, slides, links and embedded videos: explicit review acknowledgement, followed by completion. No timer or scroll event is presented as proof of reading.
- SCORM: saved package completion/passing evidence completes its bound lesson. It cannot directly complete unrelated mandatory lessons. A failed package cannot provide completion evidence. Unbound packages need author configuration.
- Course progress: required lessons count; if no lessons are marked required, all lessons count. Empty courses do not complete automatically. Fractional progress is floored so an unfinished course cannot round to 100%.
- Quiz-pass courses: all graded assessments must be passed and required lessons completed. Passing one quiz cannot bypass remaining lessons. Quiz-only courses use their graded assessments. Manual courses require explicit administrator completion; time-based courses also check recorded course duration.
- Repeated completion does not add another lesson attempt or time delta. Finishing an optional lesson after course completion preserves the course's completed state.

Apply migration `004_learner_experience` before serving this client. Existing completed lesson records remain completed; existing native-video lessons without viewing history require new evidence only if they have not already completed. Existing missing caption files and broken lesson URLs require author remediation.

## Verification

Final local checks: 55 client tests, 114 focused server tests, 10 learner MySQL integration tests, 3 job MySQL integration tests, and 76 focused security tests passed. Lint and production builds passed; inherited lint and bundle-size warnings remain.

Automated coverage includes real MySQL migration execution, fresh resume reads, ownership/tenant rejection, seek-versus-watch rules, document acknowledgement, SCORM-bound completion, quiz bypass prevention, actual discovery SQL, protected media range/caption responses, caption authoring authorization, and enrollment pagination beyond 100 records. Tests use disposable databases and media directories.

Client checks cover saved-position restoration after metadata load, runtime saved-lesson selection and deep links, keyboard acknowledgement/completion, transcript semantics, retry behavior, filter retention, all nine locale key/placeholder sets, and axe rules tagged WCAG 2 A/AA, 2.1 AA and 2.2 AA on the lesson component. In jsdom, color-contrast checks and iframe traversal are disabled; those need real-browser/content review.

Manual local Chrome checks: action cards precede statistics; filters reflow in a narrow window; Tab traverses search/category/level/skill controls with a visible focus outline; typing a skill updates the URL and yields a useful empty state; lesson heading focus and video retry controls remain visible and keyboard reachable. A local lesson stored a TED webpage as a video source. Provider URL resolution now embeds the TED player; manual verification observed playback advance to 25 seconds and confirmed provider subtitle controls. Failed native video sources show retry/open-source actions and suppress misleading saving/caption hints. No existing learner record was manually marked complete for this review.

```sh
pnpm test:client
pnpm test:security
pnpm --filter @emp-lms/server exec vitest run src/services/enrollment/learner.service.test.ts src/services/enrollment/enrollment.service.test.ts src/services/course/course.service.test.ts src/services/course/lesson.service.test.ts
pnpm --filter @emp-lms/server test:jobs:integration
pnpm lint
pnpm build
```

## Remaining acceptance work

Exact resume applies to the last successfully saved native-video checkpoint. Abrupt browser/network termination can lose the unsaved interval; there is no offline synchronization. Simultaneous devices use the latest accepted bookmark. Supported YouTube, Vimeo and TED providers own playback/captions and do not support exact resume through this implementation.

SCORM completion integration is tested, but real SCORM package hosting/API compatibility and SCORM 2004 sequencing remain unverified. xAPI is not implemented. Full audio-description support, transcript/caption quality, third-party player accessibility, tagged PDFs, NVDA/VoiceOver operation, contrast across every theme, zoom/reflow at all breakpoints, and physical cross-device playback testing remain acceptance work. An axe component pass does not establish WCAG 2.2 AA conformity.

The broader server suite remains a separate known debt: the fresh run recorded 923 tests, 771 passed, 72 failed and 80 pending, with the same failing areas as the operational-reliability baseline. Do not describe the whole LMS as regression-clean.
