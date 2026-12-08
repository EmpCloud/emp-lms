import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";
import LearnerRuntimePage from "./LearnerRuntimePage";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  complete: vi.fn(),
}));
vi.mock("@/api/client", () => ({ apiGet: mocks.get, apiPut: mocks.put }));
vi.mock("@/api/hooks", () => ({
  useCourse: () => ({
    data: {
      data: {
        title: "Safety",
        enrollment: { id: "enrollment", progress: 0 },
        modules: [
          {
            title: "Module",
            lessons: [
              {
                id: "intro",
                title: "Introduction",
                content_type: "text",
                content_text: "Introduction text",
              },
              {
                id: "video",
                title: "Saved video",
                content_type: "video",
                content_url: "https://example.com/video.mp4",
              },
            ],
          },
        ],
      },
    },
  }),
  useMarkLessonComplete: () => ({
    mutateAsync: mocks.complete,
    isPending: false,
  }),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function open(url = "/courses/safety/learn") {
  const i18n = createInstance();
  await i18n.init({ lng: "en", resources: { en: { translation: en } } });
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={query}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="/courses/:id/learn" element={<LearnerRuntimePage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe("runtime resume integration", () => {
  it("opens the saved lesson and position instead of the first unfinished lesson", async () => {
    mocks.get.mockImplementation((url) =>
      Promise.resolve({
        data: url.includes("resume")
          ? {
              lesson_id: "video",
              lessons: [
                {
                  id: "video",
                  position_seconds: 42,
                  duration_seconds: 100,
                  watched_seconds: 25,
                },
              ],
            }
          : [],
      }),
    );
    mocks.put.mockResolvedValue({ data: {} });
    const { container } = await open();
    expect(
      await screen.findByRole("heading", { name: "Saved video" }),
    ).toBeInTheDocument();
    const video = container.querySelector("video")!;
    Object.defineProperty(video, "duration", { value: 100 });
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(42);
    expect(mocks.put).toHaveBeenCalledWith(
      "/enrollments/enrollment/lessons/video/checkpoint",
      {},
    );
    expect(screen.getByRole("button", { name: "Saved video" })).toHaveAttribute(
      "aria-current",
      "step",
    );
  });
  it("honors a lesson deep link and exposes a skip link and keyboard content region", async () => {
    mocks.get.mockImplementation((url) =>
      Promise.resolve({
        data: url.includes("resume") ? { lesson_id: "video", lessons: [] } : [],
      }),
    );
    mocks.put.mockResolvedValue({ data: {} });
    await open("/courses/safety/learn?lesson=intro");
    expect(
      await screen.findByRole("heading", { name: "Introduction" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Skip to lesson content" }),
    ).toHaveAttribute("href", "#lesson-content");
    expect(
      screen
        .getAllByRole("region", { name: "Introduction" })
        .some((el) => el.getAttribute("tabindex") === "0"),
    ).toBe(true);
  });
});
