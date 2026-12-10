import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import DashboardLayout from "./DashboardLayout";

const state = vi.hoisted(() => ({ role: "org_admin", desktop: true }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/lib/auth-store", () => ({
  useAuthStore: () => ({ user: { firstName: "Test", lastName: "Admin", role: state.role }, logout: vi.fn() }),
  isAdminRole: (role: string) => role === "org_admin",
}));
vi.mock("@/components/ThemeSwitcher", () => ({ default: () => null }));
vi.mock("@/components/LanguageSwitcher", () => ({ default: () => null }));

beforeEach(() => {
  state.role = "org_admin";
  state.desktop = true;
  vi.stubGlobal("matchMedia", vi.fn(() => ({
    matches: state.desktop,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function openLayout(path = "/dashboard") {
  return render(<MemoryRouter initialEntries={[path]}>
    <Routes><Route element={<DashboardLayout />}>
      <Route path="*" element={<p>Page content</p>} />
    </Route></Routes>
  </MemoryRouter>);
}

describe("LMS sidebar", () => {
  it("keeps the catalog selected for a nested learning route", () => {
    openLayout("/courses/course-1/learn");
    expect(screen.getByRole("link", { name: "nav.courseCatalog" })).toHaveAttribute("aria-current", "page");
    expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("marks only the personal certificate view active with additional query parameters", () => {
    openLayout("/certifications?page=2&view=my&search=safety");
    expect(screen.getByRole("link", { name: "nav.myCertifications" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "nav.manageCertifications" })).not.toHaveAttribute("aria-current");
  });

  it("keeps learner compliance selected when filtering the employee view", () => {
    state.role = "employee";
    openLayout("/compliance?view=my&status=overdue");
    expect(screen.getByRole("link", { name: "nav.compliance" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "nav.users" })).not.toBeInTheDocument();
  });

  it("persists the desktop collapse preference and keeps icon links named", () => {
    openLayout();
    fireEvent.click(screen.getByRole("button", { name: "nav.closeSidebar", expanded: true }));
    expect(localStorage.getItem("emp-lms-sidebar-collapsed")).toBe("true");
    expect(document.querySelector('button[aria-controls="lms-navigation"]')).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "nav.courseCatalog" })).toHaveAttribute("title", "nav.courseCatalog");
  });

  it("opens a mobile dialog, focuses its close button, and closes with Escape", () => {
    state.desktop = false;
    openLayout();
    expect(document.querySelector("aside")).toHaveAttribute("inert");
    const trigger = screen.getByRole("button", { name: "nav.openSidebar" });
    fireEvent.click(trigger);
    const drawer = screen.getByRole("dialog", { name: "nav.brand" });
    expect(drawer).toHaveAttribute("aria-modal", "true");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toHaveAttribute("aria-label", "nav.closeSidebar");
    expect(screen.getByText("Page content").closest("main")?.parentElement).toHaveAttribute("inert");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
