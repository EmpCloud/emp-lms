import i18n from "./i18n";

/** API diagnostics are logged separately; interface copy follows the selected locale. */
export function localizedError(error: any, fallback: string): string {
  const status = error?.response?.status;
  if (status === 401) return i18n.t("application.sessionExpired");
  if (status === 403) return i18n.t("application.accessDenied");
  return fallback;
}
