import { describe, expect, it } from "vitest";
import { createInstance } from "i18next";
import en from "@/locales/en.json";
import fr from "@/locales/fr.json";

const locales = import.meta.glob<{ default: { dashboard: Record<string, string> } }>("../../locales/*.json", { eager: true });
const keys = ["courseCompletionsByMonth", "monthlyCompletionDescription", "monthlyCompletionBreakdown", "courseProgressBreakdown", "courseProgressDescription", "completions", "previous", "next", "previousActivityPage", "nextActivityPage", "workspace", "progressSummary", "completedCourses", "averageValue", "completionChange", "pointChange", "periodComparison"];

describe("dashboard localization", () => {
  it.each(Object.entries(locales))("provides chart and pagination labels in %s without English fallback", (path, locale) => {
    for (const key of keys) {
      expect(locale.default.dashboard[key], `${path}: ${key}`).toBeTruthy();
      if (!path.endsWith("/en.json")) expect(locale.default.dashboard[key]).not.toBe((en.dashboard as Record<string, string>)[key]);
    }
  });

  it("renders French headings, pagination and interpolated comparisons", async () => {
    const i18n = createInstance();
    await i18n.init({ lng: "fr", fallbackLng: "en", resources: { en: { translation: en }, fr: { translation: fr } } });
    expect(i18n.t("dashboard.courseCompletionsByMonth")).toBe("Cours terminés par mois");
    expect(i18n.t("dashboard.previous")).toBe("Précédent");
    expect(i18n.t("dashboard.next")).toBe("Suivant");
    expect(i18n.t("dashboard.averageValue", { value: "2" })).toBe("2 en moyenne");
    expect(i18n.t("dashboard.completionChange", { value: "+1" })).toContain("+1 cours terminés");
  });
});
