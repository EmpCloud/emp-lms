import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../db/adapters/index", () => ({ getDB: vi.fn() }));
vi.mock("../events/index", () => ({ lmsEvents: { emit: vi.fn() } }));
vi.mock("../config/index", () => ({
  config: { upload: { uploadDir: "/tmp/emp-lms-tests" } },
}));
vi.mock("../utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

import { getDB } from "../db/adapters/index";
import {
  getQuizForAttempt,
  reorderQuestions,
} from "../services/quiz/quiz.service";
import {
  getTracking,
  initTracking,
  updateTracking,
} from "../services/scorm/scorm.service";
import { exportAnalytics } from "../services/analytics/analytics.service";

const db = {
  findById: vi.fn(),
  findOne: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  raw: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getDB).mockReturnValue(db as any);
});

describe("Phase 1 tenant and content boundaries", () => {
  it("does not expose answer keys in a learner quiz attempt", async () => {
    db.findById.mockImplementation(async (table: string) => {
      if (table === "quizzes") {
        return {
          id: "quiz-1",
          courseId: "course-1",
          title: "Security",
          shuffleQuestions: false,
        };
      }
      if (table === "courses") return { id: "course-1", orgId: 7 };
      return null;
    });
    db.findMany.mockResolvedValue({
      data: [
        {
          id: "question-1",
          quizId: "quiz-1",
          type: "mcq",
          text: "Choose one",
          points: 1,
          sortOrder: 0,
          options: JSON.stringify([
            { id: "a", text: "A", is_correct: true, match_target: "secret", sort_order: 0 },
            { id: "b", text: "B", is_correct: false, sort_order: 1 },
          ]),
        },
        {
          id: "question-2",
          quizId: "quiz-1",
          type: "fill_blank",
          text: "Secret is ___",
          points: 1,
          sortOrder: 1,
          options: JSON.stringify([{ id: "answer", text: "classified", is_correct: true }]),
        },
      ],
    });

    const quiz = await getQuizForAttempt(7, "quiz-1", 42);

    expect(quiz.questions[0].options).toEqual([
      { id: "a", text: "A" },
      { id: "b", text: "B" },
    ]);
    expect(quiz.questions[1].options).toEqual([]);
  });

  it("rejects question ids belonging to another quiz during reorder", async () => {
    db.findById.mockImplementation(async (table: string, id: string) => {
      if (table === "quizzes") return { id: "quiz-1", courseId: "course-1" };
      if (table === "courses") return { id: "course-1", orgId: 7 };
      if (table === "questions") return { id, quizId: "quiz-2" };
      return null;
    });

    await expect(reorderQuestions(7, "quiz-1", ["foreign-question"])).rejects.toThrow(
      "must belong to the selected quiz",
    );
    expect(db.update).not.toHaveBeenCalled();
  });

  it("rejects SCORM initialization for a package from another tenant", async () => {
    db.findById.mockImplementation(async (table: string) => {
      if (table === "scorm_packages") {
        return { id: "package-1", orgId: 8, courseId: "course-1" };
      }
      if (table === "enrollments") {
        return { id: "enrollment-1", userId: 42, orgId: 7, courseId: "course-1" };
      }
      return null;
    });

    await expect(initTracking("package-1", 42, "enrollment-1", 7)).rejects.toThrow(
      "does not belong to this enrollment",
    );
    expect(db.create).not.toHaveBeenCalled();
  });

  it("rejects SCORM tracking reads whose package and enrollment courses differ", async () => {
    db.findOne.mockResolvedValue({
      id: "tracking-1",
      enrollmentId: "enrollment-1",
      packageId: "package-1",
      userId: 42,
    });
    db.findById.mockImplementation(async (table: string) => {
      if (table === "scorm_packages") {
        return { id: "package-1", orgId: 7, courseId: "course-2" };
      }
      if (table === "enrollments") {
        return { id: "enrollment-1", userId: 42, orgId: 7, courseId: "course-1" };
      }
      return null;
    });

    await expect(getTracking("package-1", 42, 7)).rejects.toThrow(
      "does not belong to this enrollment",
    );
  });

  it("rejects invalid client-reported SCORM scores before any write", async () => {
    await expect(updateTracking("package-1", 42, 7, { score: 101 })).rejects.toThrow(
      "between 0 and 100",
    );
    expect(db.findOne).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("neutralizes spreadsheet formulas in analytics CSV exports", async () => {
    db.raw.mockResolvedValue([
      {
        id: "course-1",
        title: "=HYPERLINK(\"https://example.invalid\")",
        status: "published",
        difficulty: "beginner",
        enrollment_count: 1,
        completion_count: 0,
        avg_rating: 0,
        duration_minutes: 10,
        created_at: "2026-01-01",
        published_at: "2026-01-02",
      },
    ]);

    const result = await exportAnalytics(7, "courses", "csv");

    expect(result.data).toContain("'=HYPERLINK");
    expect(result.data).not.toContain(",=HYPERLINK");
  });
});
