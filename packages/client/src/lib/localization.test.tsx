import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import i18n from "./i18n";
import { resolveLanguage, SUPPORTED_LANGUAGES } from "./locale";
import { formatDate, formatDuration, formatNumber, formatPercent, formatTime } from "./utils";
import { localizedError } from "./localized-error";
import RouteTitle from "@/components/RouteTitle";
import PageQueryError from "@/components/PageQueryError";
import RouteErrorBoundary from "@/components/RouteErrorBoundary";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Pagination from "@/components/Pagination";

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await i18n.changeLanguage("en");
});

describe("application localization", () => {
  it("normalizes supported browser language variants", () => {
    expect(resolveLanguage("fr-CA")).toBe("fr");
    expect(resolveLanguage("AR_sa")).toBe("ar");
    expect(resolveLanguage("xx-YY")).toBe("en");
    expect(resolveLanguage(null)).toBe("en");
  });

  it.each(SUPPORTED_LANGUAGES)("formats values using the selected %s locale", async (language) => {
    await i18n.changeLanguage(language);
    const date = new Date("2026-12-08T12:34:00Z");
    expect(formatNumber(1234.5)).toBe(new Intl.NumberFormat(language).format(1234.5));
    expect(formatPercent(75)).toBe(new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(0.75));
    expect(formatDate(date)).toBe(new Intl.DateTimeFormat(language, { day: "2-digit", month: "short", year: "numeric" }).format(date));
    expect(formatTime(date)).toBe(new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit" }).format(date));
    expect(formatDuration(65)).toBe(`${i18n.t("application.hourShort", { count: 1 })} ${i18n.t("application.minuteShort", { count: 5 })}`);
    expect(formatDuration(-5)).toBe(i18n.t("application.minuteShort", { count: 0 }));
  });

  it("updates a mounted page title when switching language", async () => {
    render(<MemoryRouter initialEntries={["/my-learning"]}><RouteTitle /></MemoryRouter>);
    expect(document.title).toBe("My Learning — EMP LMS");
    await act(() => i18n.changeLanguage("fr"));
    expect(document.title).toBe("Mon apprentissage — EMP LMS");
  });

  it("translates query errors and retains a working retry", async () => {
    await i18n.changeLanguage("fr");
    const retry = vi.fn();
    render(<PageQueryError title={i18n.t("application.usersCouldNotBeLoaded")} error={{ response: { status: 500, data: { message: "English backend diagnostics" } } }} onRetry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("HTTP 500");
    expect(screen.queryByText("English backend diagnostics")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: i18n.t("common.retry") }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("updates an active rendering error without exposing diagnostic text", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    function BrokenPage(): React.ReactNode { throw new Error("English stack diagnostic"); }
    render(<RouteErrorBoundary resetKey="/courses"><BrokenPage /></RouteErrorBoundary>);
    expect(screen.getByRole("heading")).toHaveTextContent("This page could not be displayed");
    await act(() => i18n.changeLanguage("fr"));
    expect(screen.getByRole("heading")).toHaveTextContent("Impossible d'afficher cette page");
    expect(screen.queryByText("English stack diagnostic")).not.toBeInTheDocument();
  });

  it("persists Arabic direction and resolves every plural category locally", async () => {
    await i18n.changeLanguage("ar-SA");
    expect(document.documentElement).toHaveAttribute("lang", "ar");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(localStorage.getItem("emp-lms-language")).toBe("ar");
    for (const count of [0, 1, 2, 3, 11, 102]) {
      const result = i18n.t("learningPaths.coursesCount", { count, returnDetails: true });
      expect(result.usedLng).toBe("ar");
      expect(result.res).not.toContain("learningPaths.");
    }
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole("button", { name: i18n.t("nav.changeLanguage") }));
    expect(screen.getByRole("menuitemradio", { checked: true })).toHaveAttribute("lang", "ar");
    await act(() => i18n.changeLanguage("fr-CA"));
    expect(document.documentElement).toHaveAttribute("dir", "ltr");
    expect(screen.getByRole("menuitemradio", { checked: true })).toHaveAttribute("lang", "fr");
  });

  it("localizes page navigation labels and displayed numbers", async () => {
    await i18n.changeLanguage("ar");
    const pageChange = vi.fn();
    render(<Pagination page={2} pageSize={10} total={50} onPageChange={pageChange} onPageSizeChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: i18n.t("pagination.page", { count: 3 }) }));
    expect(pageChange).toHaveBeenCalledWith(3);
    expect(screen.getByRole("button", { name: i18n.t("pagination.page", { count: 2 }) })).toHaveTextContent(new Intl.NumberFormat("ar").format(2));
  });

  it("uses translated action errors rather than raw server English", async () => {
    await i18n.changeLanguage("fr");
    expect(localizedError({ response: { status: 403 } }, "fallback")).toBe(i18n.t("application.accessDenied"));
    expect(localizedError({ response: { status: 401 } }, "fallback")).toBe(i18n.t("application.sessionExpired"));
    expect(localizedError({ response: { data: { message: "English error" } } }, i18n.t("settings.loadFailed"))).toBe("Impossible de charger les préférences");
  });
});
