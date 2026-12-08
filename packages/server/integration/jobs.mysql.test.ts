import { afterAll, beforeAll, describe, expect, it } from "vitest";
import knex, { type Knex } from "knex";
import { randomUUID } from "node:crypto";
import { up as initialSchema } from "../src/db/migrations/sql/001_initial_schema";
import { up as preferences } from "../src/db/migrations/sql/002_user_preferences";
import { up as complianceEnhancement } from "../src/db/migrations/sql/003_compliance_enhancement";

// A fresh database per run; never run migrations or cleanup against the app DB.
const database = `emp_lms_jobs_test_${randomUUID().replaceAll("-", "")}`;
let admin: Knex;
let sql: Knex;
let closeDB: () => Promise<void>;
let processors: typeof import("../src/jobs/index");
let databaseCreated = false;
const courseId = randomUUID();
const enrollmentId = randomUUID();
const assignmentId = randomUUID();

beforeAll(async () => {
  const host = process.env.DB_HOST || "localhost";
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) throw new Error("Integration tests require a local database");
  admin = knex({ client: "mysql2", connection: { host, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER || "root", password: process.env.DB_PASSWORD || "" } });
  await admin.raw("CREATE DATABASE ??", [database]);
  databaseCreated = true;
  sql = knex({ client: "mysql2", connection: { host, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER || "root", password: process.env.DB_PASSWORD || "", database } });
  await initialSchema(sql);
  await preferences(sql);
  await complianceEnhancement(sql);
  process.env.DB_NAME = database;
  process.env.NODE_ENV = "test";
  const adapters = await import("../src/db/adapters/index");
  await adapters.initDB();
  closeDB = adapters.closeDB;
  processors = await import("../src/jobs/index");
  await sql("courses").insert({ id: courseId, org_id: 1, title: "Job integration course", slug: "job-integration", created_by: 10, status: "published" });
  await sql("enrollments").insert({ id: enrollmentId, org_id: 1, user_id: 10, course_id: courseId });
  await sql("compliance_assignments").insert({ id: assignmentId, org_id: 1, course_id: courseId, name: "Job integration assignment", created_by: 10, assigned_to_type: "user", assigned_to_ids: "[10]", due_date: new Date() });
});

afterAll(async () => {
  if (closeDB) await closeDB();
  if (sql) await sql.destroy();
  if (admin) {
    if (!/^emp_lms_jobs_test_[a-f0-9]{32}$/.test(database)) throw new Error("Unsafe test database cleanup");
    if (databaseCreated) await admin.raw("DROP DATABASE ??", [database]);
    await admin.destroy();
  }
});

describe("scheduled processors against migrated MySQL", () => {
  it("marks overdue records once and leaves completed records unchanged", async () => {
    const overdue = randomUUID(); const completed = randomUUID();
    const past = new Date(Date.now() - 86400000);
    await sql("compliance_records").insert([
      { id: overdue, org_id: 1, user_id: 10, course_id: courseId, assignment_id: assignmentId, due_date: past, status: "not_started" },
      { id: completed, org_id: 1, user_id: 11, course_id: courseId, assignment_id: assignmentId, due_date: past, status: "completed" },
    ]);
    await processors.processComplianceCheckJob();
    await processors.processComplianceCheckJob();
    expect((await sql("compliance_records").where({ id: overdue }).first()).status).toBe("overdue");
    expect((await sql("compliance_records").where({ id: completed }).first()).status).toBe("completed");
  });

  it("actually creates reminders and does not send another on same-day retry", async () => {
    const record = randomUUID();
    await sql("compliance_records").insert({ id: record, org_id: 1, user_id: 12, course_id: courseId, assignment_id: assignmentId, due_date: new Date(Date.now() + 3 * 86400000), status: "not_started" });
    await processors.processRemindersJob();
    await processors.processRemindersJob();
    const notifications = await sql("notifications").where({ reference_id: record, type: "compliance_reminder" });
    expect(notifications).toHaveLength(1);
    expect((await sql("compliance_records").where({ id: record }).first()).last_reminder_sent_at).toBeTruthy();
  });

  it("expires due certificates, warns about upcoming expiry, and deduplicates retry notifications", async () => {
    const expired = randomUUID(); const upcoming = randomUUID(); const revoked = randomUUID();
    await sql("certificates").insert([
      { id: expired, org_id: 1, user_id: 10, course_id: courseId, enrollment_id: enrollmentId, certificate_number: "JOB-EXPIRED", status: "active", expires_at: new Date(Date.now() - 86400000) },
      { id: upcoming, org_id: 1, user_id: 10, course_id: courseId, enrollment_id: enrollmentId, certificate_number: "JOB-UPCOMING", status: "active", expires_at: new Date(Date.now() + 10 * 86400000) },
      { id: revoked, org_id: 1, user_id: 10, course_id: courseId, enrollment_id: enrollmentId, certificate_number: "JOB-REVOKED", status: "revoked", expires_at: new Date(Date.now() - 86400000) },
    ]);
    await processors.processCertificateExpiryJob();
    await processors.processCertificateExpiryJob();
    expect((await sql("certificates").where({ id: expired }).first()).status).toBe("expired");
    expect((await sql("certificates").where({ id: upcoming }).first()).status).toBe("active");
    expect((await sql("certificates").where({ id: revoked }).first()).status).toBe("revoked");
    expect(await sql("notifications").where({ reference_id: expired, type: "certificate_expired" })).toHaveLength(1);
    expect(await sql("notifications").where({ reference_id: upcoming, type: "certificate_expiring" })).toHaveLength(1);
    expect(await sql("notifications").where({ reference_id: revoked })).toHaveLength(0);
  });
});

