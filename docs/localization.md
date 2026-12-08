# LMS application localization

The client supports English, Hindi, Spanish, French, German, Arabic, Portuguese,
Japanese, and Chinese. Interface messages live in `packages/client/src/locales`.

This pass covers the remaining page labels, loading and failure screens, filters,
notifications, table descriptions, rating controls, pagination, browser titles,
duration units, percentages, and selected-locale date/time/number formatting.
Regional browser language tags resolve to a supported base language. Arabic sets
the document direction and uses all six plural categories. Its closed mobile
sidebar transform no longer displaces the desktop sidebar.

Authored course titles, lessons, discussions, people, organization names, product
names, language endonyms, URLs, and technical identifiers retain their source
values. This does not automatically translate authored content, third-party
SCORM packages, server-generated certificates, or email templates.

## Adding interface copy

1. Add a semantic key to English and translate it in all eight other catalogs.
2. Use `t()` for visible text, placeholders, notifications, and accessible names.
   Keep enum values and submitted identifiers stable; translate their labels.
3. Preserve every interpolation placeholder. For plural keys provide the forms
   required by the language, especially Arabic's zero/one/two/few/many/other.
4. Use the formatting helpers in `lib/utils.ts` for displayed values. CSS widths,
   API payloads, machine-readable timestamps, and IDs must remain unformatted.
5. Translate action failures locally instead of displaying raw English API
   diagnostics. Keep diagnostics in development tools/logs.

## Verification

`pnpm check:localization` checks all nine catalogs for missing or unexpected keys,
empty/damaged values, interpolation mismatches, and plural resolution with English
fallback disabled. TypeScript AST checks catch untranslated JSX text, rendered
string branches, template labels, notification literals, and absent static keys.
The checker has regression tests and runs in CI and `verify:phase1`.

The static checker does not prove translation quality or inspect arbitrary
runtime-generated text. Review dynamic translation keys and new enum labels.

`pnpm test:client` includes real i18next tests for all supported locales, regional
language selection, persisted language/direction, mounted browser-title updates,
query errors, render-error recovery text, pagination, and API error localization.

Manual local checks on 8 December 2026 verified French My Learning labels/title
and Arabic My Learning at mobile and desktop widths, including the sidebar.
The initial English language was restored. These checks are not a native-speaker
linguistic review or a complete accessibility-conformance audit.
