vi.mock("@/components/LearnerActions", () => ({ default: () => null }));
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import fr from "@/locales/fr.json";
import MyLearningPage from "./MyLearningPage";

vi.mock("@/api/hooks", () => ({ useMyLearningSummary: () => ({ data: { data: { completed: 0, in_progress: 0, average_progress: 0 } } }), useMyEnrollments: () => ({ data: { data: [] }, refetch: vi.fn() }) }));
vi.mock("@/lib/utils", () => ({ formatDate: (value: string) => value, formatNumber: (value: number) => String(value), formatPercent: (value: number) => `${value}%` }));
const locales = import.meta.glob<{ default: { myLearning: Record<string, string> } }>("../../locales/*.json", { eager: true });

describe("My Learning translations", () => {
  it.each(Object.entries(locales))("includes summary and search translations in %s", (_, locale) => {
    for (const key of ["tabInProgress", "tabCompleted", "averageProgress", "searchLabel", "searchPlaceholder"]) {
      expect(locale.default.myLearning[key]).toBeTruthy();
    }
  });

  it("renders the French summary and search without English labels", async () => {
    const i18n = createInstance();
    await i18n.init({ lng: "fr", resources: { fr: { translation: fr } } });
    render(<I18nextProvider i18n={i18n}><MemoryRouter><MyLearningPage /></MemoryRouter></I18nextProvider>);
    expect(screen.getByText("Progression moyenne")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Rechercher dans votre apprentissage" })).toHaveAttribute("placeholder", "Rechercher des cours");
    expect(screen.getByText("En cours", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("Terminés", { selector: "p" })).toBeInTheDocument();
    for (const text of ["In progress", "Completed", "Average progress"]) expect(screen.queryByText(text)).not.toBeInTheDocument();
  });
});
