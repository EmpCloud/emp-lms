vi.mock("@/components/LearnerActions", () => ({ default: () => null }));
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardPage from "./DashboardPage";

const state = vi.hoisted(() => ({ role: "org_admin", refresh: vi.fn(), bar: {} as any, axis: {} as any }));
vi.mock("@/lib/auth-store", () => ({
  useAuthStore: (select: any) => select({ user: { role: state.role } }),
  isAdminRole: (role: string) => role === "org_admin",
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string, options?: any) => options?.defaultValue || key }) }));
vi.mock("@/lib/utils", () => ({ formatDate: (value: string) => value.slice(0, 10), formatTime: () => "12:00", formatNumber: (value: number) => String(value), formatPercent: (value: number) => `${value}%` }));
vi.mock("@/api/hooks", () => ({
  useOverviewAnalytics: () => ({ data: { data: { total_courses: 12, total_enrollments: 10, completed_enrollments: 10, completion_by_month: [{ month: "2026-12", completions: 1 }] } }, refetch: state.refresh, dataUpdatedAt: 1 }),
  useMyEnrollments: () => ({ data: { data: [{ id: "enrollment-1", course_id: "course-1", courseTitle: "Safety essentials", status: "in_progress", progress: 50, updated_at: new Date().toISOString() }] }, refetch: state.refresh, dataUpdatedAt: 1 }),
  useMyCertificates: () => ({ data: { data: [] }, refetch: state.refresh }),
  useMyPoints: () => ({ data: { data: { streak: 1 } }, refetch: state.refresh }),
}));
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  Bar: (props: any) => { state.bar = props; return null; },
  YAxis: (props: any) => { state.axis = props; return null; },
  XAxis: () => null, CartesianGrid: () => null, Tooltip: () => null,
}));

beforeEach(() => { cleanup(); state.role = "org_admin"; state.refresh.mockClear(); });
const openDashboard = () => render(<MemoryRouter><DashboardPage /></MemoryRouter>);

describe("dashboard display and controls", () => {
  it("keeps single-month bars narrow and count ticks integral", () => {
    openDashboard();
    expect(screen.getByText("Learning workspace")).toBeInTheDocument();
    expect(state.bar.maxBarSize).toBe(48);
    expect(state.axis.allowDecimals).toBe(false);
    expect(state.axis.domain[1](1)).toBe(4);
    expect(state.axis.domain[1](12)).toBe(12);
  });

  it("refreshes all four dashboard data sources", () => {
    openDashboard();
    fireEvent.click(screen.getByRole("button", { name: "dashboard.refresh" }));
    expect(state.refresh).toHaveBeenCalledTimes(4);
  });

  it("retains customization and persists hidden cards", () => {
    openDashboard();
    fireEvent.click(screen.getByRole("button", { name: "dashboard.customize" }));
    fireEvent.click(screen.getByLabelText("dashboard.totalCourses"));
    expect(JSON.parse(localStorage.getItem("lms-dashboard-hidden-cards") || "[]")).toContain("courses");
  });

  it("keeps learner progress on a 0–100 percentage axis", () => {
    state.role = "employee";
    openDashboard();
    expect(state.axis.domain).toEqual([0, 100]);
    expect(state.axis.tickFormatter(50)).toBe("50%");
    expect(screen.getByText("Safety essentials", { selector: "p" })).toBeInTheDocument();
  });
});
