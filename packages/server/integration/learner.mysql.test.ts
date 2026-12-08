import { afterAll, beforeAll, describe, expect, it } from "vitest";
import knex, { type Knex } from "knex";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Server } from "node:http";
import { up as initial } from "../src/db/migrations/sql/001_initial_schema";
import { up as preferences } from "../src/db/migrations/sql/002_user_preferences";
import { up as compliance } from "../src/db/migrations/sql/003_compliance_enhancement";
import { up as learner } from "../src/db/migrations/sql/004_learner_experience";

const database = `emp_lms_learner_test_${randomUUID().replaceAll("-", "")}`;
const uploads = path.resolve("logs", database);
let sql: Knex;
let admin: Knex;
let created = false;
let closeDB: () => Promise<void>;
let http: Server;
let actions: typeof import("../src/services/enrollment/learner.service");
let enrollmentService: typeof import("../src/services/enrollment/enrollment.service");
let courseService: typeof import("../src/services/course/course.service");
let base = "";
let bearer = "";
let adminBearer = "";
let otherBearer = "";
const courseId = randomUUID();
const moduleId = randomUUID();
const enrollmentId = randomUUID();
const video = randomUUID();
const document = randomUUID();
const scorm = randomUUID();
const otherCourse = randomUUID();
const otherModule = randomUUID();
const otherLesson = randomUUID();

beforeAll(async () => {
  const host = process.env.DB_HOST || "localhost";
  if (!["localhost", "127.0.0.1", "::1"].includes(host))
    throw new Error("Tests require a local database");
  const connection = {
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
  };
  admin = knex({ client: "mysql2", connection: { ...connection } });
  await admin.raw("CREATE DATABASE ??", [database]);
  created = true;
  sql = knex({ client: "mysql2", connection: { ...connection, database } });
  await initial(sql);
  await preferences(sql);
  await compliance(sql);
  await learner(sql);
  process.env.DB_NAME = database;
  process.env.UPLOAD_DIR = uploads;
  process.env.NODE_ENV = "test";
  const adapters = await import("../src/db/adapters/index");
  await adapters.initDB();
  closeDB = adapters.closeDB;
  actions = await import("../src/services/enrollment/learner.service");
  enrollmentService = await import(
    "../src/services/enrollment/enrollment.service"
  );
  courseService = await import("../src/services/course/course.service");
  await sql("courses").insert([
    {
      id: courseId,
      org_id: 1,
      title: "Accessible safety",
      slug: "accessible-safety",
      created_by: 10,
      status: "published",
      is_mandatory: true,
      duration_minutes: 30,
      difficulty: "beginner",
      metadata: JSON.stringify({
        skills: ["Safety"],
        roles: ["Engineer"],
        language: "fr",
      }),
    },
    {
      id: otherCourse,
      org_id: 2,
      title: "Other tenant",
      slug: "other-tenant",
      created_by: 10,
      status: "published",
    },
  ]);
  await sql("course_modules").insert([
    { id: moduleId, course_id: courseId, title: "Safety" },
    { id: otherModule, course_id: otherCourse, title: "Other" },
  ]);
  await sql("lessons").insert([
    {
      id: video,
      module_id: moduleId,
      title: "Video",
      content_type: "video",
      content_url: "/uploads/videos/1/video.mp4",
      captions_url: "/uploads/videos/1/captions.vtt",
      transcript_text: "Accessible transcript",
      sort_order: 0,
    },
    {
      id: document,
      module_id: moduleId,
      title: "Document",
      content_type: "document",
      content_url: "https://example.com/policy.pdf",
      sort_order: 1,
    },
    {
      id: scorm,
      module_id: moduleId,
      title: "SCORM",
      content_type: "scorm",
      sort_order: 2,
    },
    {
      id: otherLesson,
      module_id: otherModule,
      title: "Other",
      content_type: "text",
      content_text: "Other tenant",
    },
  ]);
  await sql("enrollments").insert([
    { id: enrollmentId, org_id: 1, user_id: 10, course_id: courseId },
    { id: randomUUID(), org_id: 2, user_id: 10, course_id: otherCourse },
  ]);
  await fs.mkdir(path.join(uploads, "videos", "1"), { recursive: true });
  await fs.writeFile(
    path.join(uploads, "videos", "1", "video.mp4"),
    "test-media-bytes",
  );
  await fs.writeFile(
    path.join(uploads, "videos", "1", "captions.vtt"),
    "WEBVTT\n\n00:00.000 --> 00:01.000\nSafety\n",
  );
  const express = (await import("express")).default;
  const jwt = (await import("jsonwebtoken")).default;
  const { config } = await import("../src/config");
  bearer = jwt.sign(
    { empcloudOrgId: 1, empcloudUserId: 10, role: "employee" },
    config.jwt.secret,
  );
  otherBearer = jwt.sign(
    { empcloudOrgId: 1, empcloudUserId: 99, role: "employee" },
    config.jwt.secret,
  );
  const app = express();
  adminBearer = jwt.sign(
    { empcloudOrgId: 1, empcloudUserId: 10, role: "org_admin" },
    config.jwt.secret,
  );
  app.use(express.json());
  app.use(
    "/api/v1/videos",
    (await import("../src/api/routes/video.routes")).videoRoutes,
  );
  app.use(
    "/api/v1/learner-media",
    (await import("../src/api/routes/learner-media.routes")).learnerMediaRoutes,
  );
  app.use(
    "/api/v1/enrollments",
    (await import("../src/api/routes/enrollment.routes")).enrollmentRoutes,
  );
  app.use(
    (await import("../src/api/middleware/error.middleware")).errorHandler,
  );
  await new Promise<void>((resolve) => {
    http = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${(http.address() as { port: number }).port}`;
});

afterAll(async () => {
  if (http)
    await new Promise<void>((resolve, reject) =>
      http.close((error) => (error ? reject(error) : resolve())),
    );
  if (closeDB) await closeDB();
  if (sql) await sql.destroy();
  if (admin) {
    if (!/^emp_lms_learner_test_[a-f0-9]{32}$/.test(database))
      throw new Error("Unsafe test DB cleanup");
    if (created) await admin.raw("DROP DATABASE ??", [database]);
    await admin.destroy();
  }
  const relative = path.relative(path.resolve("logs"), uploads);
  if (
    relative === database &&
    /^emp_lms_learner_test_[a-f0-9]{32}$/.test(relative)
  )
    await fs.rm(uploads, { recursive: true, force: true });
});

describe("learner workflows on migrated MySQL", () => {
  it("persists the exact lesson/position across fresh reads without setting completion", async () => {
    await actions.saveCheckpoint(1, 10, enrollmentId, video, {
      position_seconds: 42.25,
      duration_seconds: 100,
      watched_delta: 0,
    });
    const resumed = await actions.getResume(1, 10, courseId);
    expect(resumed.lesson_id).toBe(video);
    expect(
      Number(resumed.lessons.find((l) => l.id === video)?.position_seconds),
    ).toBe(42.25);
    expect(resumed.lessons.find((l) => l.id === video)?.is_completed).toBe(0);
    expect(
      (await sql("enrollments").where({ id: enrollmentId }).first()).status,
    ).toBe("in_progress");
  });
  it("rejects another user, another tenant, and a lesson outside the enrollment", async () => {
    await expect(
      actions.saveCheckpoint(1, 99, enrollmentId, video, { watched_delta: 0 }),
    ).rejects.toThrow("not found");
    await expect(
      actions.saveCheckpoint(2, 10, enrollmentId, video, { watched_delta: 0 }),
    ).rejects.toThrow("not found");
    await expect(
      actions.saveCheckpoint(1, 10, enrollmentId, otherLesson, {
        watched_delta: 0,
      }),
    ).rejects.toThrow("not found");
    const response = await fetch(
      `${base}/api/v1/enrollments/${enrollmentId}/lessons/${video}/checkpoint`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${otherBearer}`,
          "Content-Type": "application/json",
        },
        body: "{}",
      },
    );
    expect(response.status).toBe(404);
  });
  it("does not allow seeking to bypass video completion and retains completion on later bookmarks", async () => {
    await expect(
      enrollmentService.markLessonComplete(1, enrollmentId, video),
    ).rejects.toThrow("90%");
    await sql("lesson_progress")
      .where({ enrollment_id: enrollmentId, lesson_id: video })
      .update({ watched_seconds: 90, duration_seconds: 100 });
    await enrollmentService.markLessonComplete(1, enrollmentId, video);
    await actions.saveCheckpoint(1, 10, enrollmentId, video, {
      position_seconds: 3,
      watched_delta: 0,
    });
    expect(
      (
        await sql("lesson_progress")
          .where({ enrollment_id: enrollmentId, lesson_id: video })
          .first()
      ).is_completed,
    ).toBe(1);
  });
  it("requires explicit document acknowledgement and refuses unverified SCORM completion", async () => {
    await expect(
      enrollmentService.markLessonComplete(1, enrollmentId, document),
    ).rejects.toThrow("Confirm");
    await actions.saveCheckpoint(1, 10, enrollmentId, document, {
      review_acknowledged: true,
      watched_delta: 0,
    });
    await enrollmentService.markLessonComplete(1, enrollmentId, document);
    await expect(
      enrollmentService.markLessonComplete(1, enrollmentId, scorm),
    ).rejects.toThrow("SCORM");
    expect((await actions.getResume(1, 10, courseId)).lesson_id).toBe(document);
  });
  it("SCORM completes its bound lesson without completing another mandatory lesson", async () => {
    const extra = randomUUID();
    const packageId = randomUUID();
    await sql("lessons").insert({
      id: extra,
      module_id: moduleId,
      title: "Review",
      content_type: "text",
      content_text: "Review required",
      sort_order: 3,
    });
    await sql("scorm_packages").insert({
      id: packageId,
      org_id: 1,
      course_id: courseId,
      lesson_id: scorm,
      title: "Test activity",
      version: "1.2",
      entry_point: "index.html",
      package_url: "/test-package",
    });
    const service = await import("../src/services/scorm/scorm.service");
    await service.initTracking(packageId, 10, enrollmentId, 1);
    await service.commitTracking(packageId, 10, 1, {
      status: "completed",
      completion_status: "completed",
    });
    expect(
      (
        await sql("lesson_progress")
          .where({ enrollment_id: enrollmentId, lesson_id: scorm })
          .first()
      ).is_completed,
    ).toBe(1);
    expect(
      (await sql("enrollments").where({ id: enrollmentId }).first()).status,
    ).toBe("in_progress");
    await sql("courses")
      .where({ id: courseId })
      .update({ completion_criteria: "quiz_pass" });
    const quiz = randomUUID();
    const question = randomUUID();
    await sql("quizzes").insert({
      id: quiz,
      course_id: courseId,
      title: "Safety assessment",
      type: "graded",
    });
    await sql("questions").insert({
      id: question,
      quiz_id: quiz,
      type: "mcq",
      text: "Safe choice?",
      options: JSON.stringify([{ id: "safe", text: "Safe", is_correct: true }]),
    });
    const quizzes = await import("../src/services/quiz/quiz.service");
    await quizzes.submitQuizAttempt(1, 10, quiz, enrollmentId, [
      { question_id: question, selected_options: ["safe"] },
    ]);
    // Passing a quiz cannot bypass the outstanding mandatory text lesson.
    expect(
      (await sql("enrollments").where({ id: enrollmentId }).first()).status,
    ).toBe("in_progress");
    await actions.saveCheckpoint(1, 10, enrollmentId, extra, {
      review_acknowledged: true,
      watched_delta: 0,
    });
    await enrollmentService.markLessonComplete(1, enrollmentId, extra);
    expect(
      (await sql("enrollments").where({ id: enrollmentId }).first()).status,
    ).toBe("completed");
  });
  it("filters skill, role, language, difficulty and duration using actual course metadata", async () => {
    const filters = {
      skill: "Safety",
      role: "Engineer",
      language: "fr",
      difficulty: "beginner",
      max_duration: 30,
    };
    expect(
      (await courseService.listCourses(1, filters)).data.map((c) => c.id),
    ).toEqual([courseId]);
    expect(
      (await courseService.listCourses(1, { ...filters, language: "de" }))
        .total,
    ).toBe(0);
    expect((await courseService.listCourses(2, filters)).total).toBe(0);
    expect(
      (await courseService.listCourses(1, { ...filters, max_duration: 15 }))
        .total,
    ).toBe(0);
  });
  it("excludes completed courses and other-tenant records from required actions", async () => {
    const result = await actions.getLearnerActions(1, 10);
    expect(result.continue_learning).toBeNull();
    expect(result.required).toEqual([]);
    expect((await actions.getLearnerActions(1, 99)).required).toEqual([]);
  });
  it("paginates beyond 100 enrollments and calculates a tenant-scoped summary", async () => {
    const ids = Array.from({ length: 105 }, () => randomUUID());
    await sql("courses").insert(
      ids.map((id, i) => ({
        id,
        org_id: 1,
        title: `Pageable ${i}`,
        slug: `pageable-${i}`,
        created_by: 10,
        status: "published",
      })),
    );
    await sql("enrollments").insert(
      ids.map((id) => ({
        id: randomUUID(),
        org_id: 1,
        user_id: 10,
        course_id: id,
      })),
    );
    const page = await enrollmentService.listUserEnrollments(1, 10, {
      status: "active",
      page: 2,
      perPage: 100,
      search: "Pageable",
    });
    expect(page.total).toBe(105);
    expect(page.data).toHaveLength(5);
    const summary = await actions.getLearningSummary(1, 10);
    expect(summary.in_progress).toBe(105);
    expect(summary.completed).toBe(1);
    expect((await actions.getLearningSummary(1, 99)).completed).toBe(0);
  });
  it("lets only authors upload WebVTT and persists captions/transcripts on lessons", async () => {
    const endpoint = `${base}/api/v1/videos/captions`;
    const post = (token: string, content: string) =>
      fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content }),
      });
    expect((await post(bearer, "WEBVTT\n")).status).toBe(403);
    expect((await post(adminBearer, "invalid captions")).status).toBe(422);
    const response = await post(
      adminBearer,
      "WEBVTT\n\n00:00.000 --> 00:01.000\nSafety\n",
    );
    expect(response.status).toBe(201);
    const { data } = await response.json();
    const service = await import("../src/services/course/lesson.service");
    await service.updateLesson(1, video, {
      captions_url: data.url,
      captions_language: "fr",
      transcript_text: "Safety transcript",
    });
    const saved = await service.getLesson(moduleId, video);
    expect(saved.captionsUrl).toBe(data.url);
    expect(saved.transcriptText).toBe("Safety transcript");
  });
  it("serves authorized range requests and captions without public upload access", async () => {
    const response = await fetch(
      `${base}/api/v1/learner-media/${enrollmentId}/${video}`,
      { headers: { Authorization: `Bearer ${bearer}` } },
    );
    expect(response.status).toBe(200);
    const { data } = await response.json();
    const denied = await fetch(
      `${base}/api/v1/learner-media/${enrollmentId}/${video}`,
      { headers: { Authorization: `Bearer ${otherBearer}` } },
    );
    expect(denied.status).toBe(404);
    const media = await fetch(base + data.content, {
      headers: { Range: "bytes=0-3" },
    });
    expect(media.status).toBe(206);
    expect(await media.text()).toBe("test");
    expect(media.headers.get("cache-control")).toContain("no-store");
    const captions = await fetch(base + data.captions);
    expect(captions.headers.get("content-type")).toContain("text/vtt");
    expect(await captions.text()).toContain("WEBVTT");
    const forged = await fetch(
      `${base}/api/v1/learner-media/file?token=${bearer}`,
    );
    expect(forged.status).toBe(403);
    const grant = new URL(data.content, base).searchParams.get("token");
    const apiAccess = await fetch(`${base}/api/v1/enrollments/actions`, {
      headers: { Authorization: `Bearer ${grant}` },
    });
    expect(apiAccess.status).toBe(401);
  });
});
