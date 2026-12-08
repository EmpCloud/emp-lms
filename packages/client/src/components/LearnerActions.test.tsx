import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";
import LearnerActions from "./LearnerActions";

const get = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({ apiGet: get }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
async function open() {
  const i18n = createInstance(); await i18n.init({ lng: "en", resources: { en: { translation: en } } });
  const query = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={query}><I18nextProvider i18n={i18n}><MemoryRouter><LearnerActions /></MemoryRouter></I18nextProvider></QueryClientProvider>);
}
describe("learner next actions", () => {
  it("links directly to the resumable runtime and explains empty required/deadline lists", async () => {
    get.mockResolvedValue({ data: { continue_learning: { course_id: "safety", title: "Safety essentials" }, required: [], deadlines: [] } });
    await open();
    expect(await screen.findByRole("link", { name: "Resume lesson" })).toHaveAttribute("href", "/courses/safety/learn");
    expect(screen.getByText("No required training pending.")).toBeInTheDocument();
    expect(screen.getByText("No pending compliance deadlines.")).toBeInTheDocument();
  });
  it("retains a useful error and safely retries", async () => {
    get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ data: { required: [], deadlines: [] } });
    await open(); await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Browse Catalog" })).toHaveAttribute("href", "/courses");
    expect(get).toHaveBeenCalledTimes(2);
  });
});

const locales = import.meta.glob<{ default: typeof en }>("../locales/*.json", { eager: true });
describe("learner translations", () => {
  it.each(Object.entries(locales))("provides valid learner labels in %s", (_, locale) => {
    expect(Object.keys(locale.default.learnerExperience).sort()).toEqual(Object.keys(en.learnerExperience).sort());
    for (const [key, value] of Object.entries(locale.default.learnerExperience)) {
      expect(value, key).not.toMatch(/[?\uFFFD]/);
      expect(value, key).toBeTruthy();
      const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
      expect(placeholders(value), key).toEqual(placeholders(en.learnerExperience[key as keyof typeof en.learnerExperience]));
    }
    expect(locale.default.common.retry).toBeTruthy();
  });
});
