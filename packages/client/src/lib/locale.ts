export const SUPPORTED_LANGUAGES = ["en", "hi", "es", "fr", "de", "ar", "pt", "ja", "zh"] as const;
export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];

export function resolveLanguage(language?: string | null): SupportedLanguage {
  const base = language?.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGUAGES.includes(base as SupportedLanguage) ? base as SupportedLanguage : "en";
}
