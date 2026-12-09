import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import CourseListPage from "./CourseListPage";
const state = vi.hoisted(() => ({ params: {} as Record<string, unknown>, retry: vi.fn() }));
vi.mock("@/lib/auth-store", () => ({ useAuthStore: (select: any) => select({ user: { role: "employee" } }), isAdminRole: () => false }));
vi.mock("react-i18next", async (original) => ({ ...await original<typeof import("react-i18next")>(), useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/api/hooks", () => ({
  useCourses: (params: any) => { state.params = params; return { isError: true, refetch: state.retry }; },
  useCategories: () => ({ data: { data: [] } }),
  useDeleteCourse: () => ({ isPending: false }),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function HistoryBack() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>Go back</button>;
}

describe("discovery filter persistence", () => {
  it("preserves a concurrent skill filter when a debounced search completes", async () => {
    render(<MemoryRouter><CourseListPage /></MemoryRouter>);
    fireEvent.change(screen.getByRole("searchbox", { name: "courseList.searchPlaceholder" }), { target: { value: "safety" } });
    fireEvent.change(screen.getByRole("textbox", { name: "learnerExperience.skill" }), { target: { value: "Compliance" } });
    await waitFor(() => expect(state.params).toMatchObject({ search: "safety", skill: "Compliance" }));
  });

  it("restores the search input when navigating back to an earlier search", async () => {
    render(<MemoryRouter initialEntries={["/courses?search=alpha", "/courses?search=beta"]}>
      <HistoryBack /><CourseListPage />
    </MemoryRouter>);
    expect(screen.getByRole("searchbox")).toHaveValue("beta");
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    await waitFor(() => expect(screen.getByRole("searchbox")).toHaveValue("alpha"));
    await waitFor(() => expect(state.params).toMatchObject({ search: "alpha" }));
  });

  it("keeps URL filters on errors and sends the server's pagination/filter names", () => {
    render(<MemoryRouter initialEntries={["/courses?skill=Safety&role=Engineer&language=fr&max_duration=30&difficulty=Beginner&pageSize=25"]}><CourseListPage /></MemoryRouter>);
    expect(state.params).toMatchObject({ skill: "Safety", role: "Engineer", language: "fr", max_duration: "30", difficulty: "beginner", perPage: 25, status: "published" });
    expect(screen.getByRole("textbox", { name: "learnerExperience.skill" })).toHaveValue("Safety");
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));
    expect(state.retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("textbox", { name: "learnerExperience.skill" })).toHaveValue("Safety");
    expect(screen.queryByText("courseList.noCoursesFound")).not.toBeInTheDocument();
  });
});
