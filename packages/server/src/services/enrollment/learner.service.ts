import { v4 as uuid } from "uuid";
import { z } from "zod";
import { getEmbeddedVideoUrl } from "@emp-lms/shared";
import { getKnex } from "../../db/adapters/knex.adapter";
import { NotFoundError, BadRequestError } from "../../utils/errors";

export const checkpointSchema = z.object({
  position_seconds: z.number().finite().min(0).max(604800).optional(),
  duration_seconds: z.number().finite().min(0).max(604800).optional(),
  watched_delta: z.number().finite().min(0).max(15).default(0),
  playback_rate: z.number().finite().min(0.25).max(2).optional(),
  review_acknowledged: z.boolean().optional(),
});
export type Checkpoint = z.infer<typeof checkpointSchema>;

// Serialize updates on the enrollment so two tabs cannot lose accumulated progress.
// Bookmarks never set completion, and ownership always comes from the signed-in user.
export async function saveCheckpoint(
  orgId: number,
  userId: number,
  enrollmentId: string,
  lessonId: string,
  input: Checkpoint,
) {
  const data = checkpointSchema.parse(input);
  const db = getKnex();
  return db.transaction(async (trx) => {
    const enrollment = await trx("enrollments")
      .where({ id: enrollmentId, org_id: orgId, user_id: userId })
      .forUpdate()
      .first();
    if (!enrollment || enrollment.status === "dropped")
      throw new NotFoundError("Enrollment", enrollmentId);
    const lesson = await trx("lessons as l")
      .join("course_modules as m", "m.id", "l.module_id")
      .where({ "l.id": lessonId, "m.course_id": enrollment.course_id })
      .select("l.*")
      .first();
    if (!lesson) throw new NotFoundError("Lesson", lessonId);
    const previous = await trx("lesson_progress")
      .where({ enrollment_id: enrollmentId, lesson_id: lessonId })
      .first();
    const duration =
      data.duration_seconds || Number(previous?.duration_seconds || 0);
    const position = Math.min(
      data.position_seconds ?? Number(previous?.position_seconds || 0),
      duration || 604800,
    );
    // Wall-time cap prevents an out-of-order/burst of requests crediting arbitrary watch time.
    const elapsed = previous
      ? Math.max(
          0,
          (Date.now() - new Date(previous.updated_at).getTime()) / 1000,
        )
      : 0;
    const credit =
      lesson.content_type === "video"
        ? Math.min(data.watched_delta, elapsed * (data.playback_rate ?? 1), 15)
        : 0;
    const watched = Math.min(
      Number(previous?.watched_seconds || 0) + credit,
      duration || 604800,
    );
    const values = {
      position_seconds: position,
      duration_seconds: duration,
      watched_seconds: watched,
      review_acknowledged:
        data.review_acknowledged ?? Boolean(previous?.review_acknowledged),
      updated_at: new Date(),
    };
    if (previous)
      await trx("lesson_progress").where({ id: previous.id }).update(values);
    else
      await trx("lesson_progress").insert({
        id: uuid(),
        enrollment_id: enrollmentId,
        lesson_id: lessonId,
        ...values,
      });
    await trx("enrollments")
      .where({ id: enrollmentId })
      .update({
        last_lesson_id: lessonId,
        last_accessed_at: new Date(),
        ...(enrollment.status === "enrolled"
          ? {
              status: "in_progress",
              started_at: enrollment.started_at || new Date(),
            }
          : {}),
      });
    return { lesson_id: lessonId, ...values };
  });
}

export async function getResume(
  orgId: number,
  userId: number,
  courseId: string,
) {
  const db = getKnex();
  const enrollment = await db("enrollments")
    .where({ org_id: orgId, user_id: userId, course_id: courseId })
    .whereNot("status", "dropped")
    .first();
  if (!enrollment) throw new NotFoundError("Enrollment");
  const lessons = await db("lessons as l")
    .join("course_modules as m", "m.id", "l.module_id")
    .leftJoin("lesson_progress as p", function () {
      this.on("p.lesson_id", "=", "l.id").andOnVal(
        "p.enrollment_id",
        enrollment.id,
      );
    })
    .where("m.course_id", courseId)
    .orderBy("m.sort_order")
    .orderBy("l.sort_order")
    .select(
      "l.id",
      "p.is_completed",
      "p.position_seconds",
      "p.duration_seconds",
      "p.watched_seconds",
      "p.review_acknowledged",
    );
  const active =
    lessons.find((l) => l.id === enrollment.last_lesson_id) ||
    lessons.find((l) => !l.is_completed) ||
    lessons[0];
  return {
    enrollment_id: enrollment.id,
    lesson_id: active?.id ?? null,
    lessons,
  };
}

export function isEmbeddedVideo(url: string): boolean {
  return Boolean(getEmbeddedVideoUrl(url));
}

export async function getLearnerActions(orgId: number, userId: number) {
  const db = getKnex();
  const enrolled = () =>
    db("enrollments as e")
      .join("courses as c", "c.id", "e.course_id")
      .where({ "e.org_id": orgId, "e.user_id": userId, "c.org_id": orgId })
      .whereIn("e.status", ["enrolled", "in_progress"])
      .select(
        "e.id",
        "e.course_id",
        "e.last_lesson_id",
        "e.progress_percentage",
        "e.due_date",
        "c.title",
      );
  const [continuation, required, deadlines] = await Promise.all([
    enrolled()
      .whereNotNull("e.last_accessed_at")
      .orderBy("e.last_accessed_at", "desc")
      .first(),
    enrolled()
      .where("c.is_mandatory", true)
      .orderByRaw("e.due_date IS NULL, e.due_date ASC")
      .limit(3),
    db("compliance_records as r")
      .join("courses as c", "c.id", "r.course_id")
      .where({ "r.org_id": orgId, "r.user_id": userId, "c.org_id": orgId })
      .whereNot("r.status", "completed")
      .whereNotNull("r.due_date")
      .orderBy("r.due_date")
      .limit(3)
      .select("r.id", "r.course_id", "r.due_date", "c.title"),
  ]);
  return { continue_learning: continuation || null, required, deadlines };
}

export async function getLearningSummary(orgId: number, userId: number) {
  const [row] = await getKnex().raw(
    `SELECT
    SUM(status IN ('enrolled', 'in_progress', 'failed')) AS in_progress,
    SUM(status = 'completed') AS completed,
    AVG(progress_percentage) AS average_progress
    FROM enrollments WHERE org_id = ? AND user_id = ? AND status <> 'dropped'`,
    [orgId, userId],
  );
  return {
    in_progress: Number(row[0]?.in_progress || 0),
    completed: Number(row[0]?.completed || 0),
    average_progress: Math.round(Number(row[0]?.average_progress || 0)),
  };
}

// Client watch data is a learning aid, not an anti-cheating or proctoring guarantee.
export function requireLessonEvidence(
  lesson: Record<string, any>,
  progress: Record<string, any> | undefined,
): void {
  const type = lesson.content_type ?? lesson.contentType;
  const url = lesson.content_url ?? lesson.contentUrl ?? "";
  if (type === "xapi")
    throw new BadRequestError("xAPI completion is not supported");
  if (type === "video" && !isEmbeddedVideo(url)) {
    const duration = Number(progress?.duration_seconds || 0);
    if (!duration || Number(progress?.watched_seconds || 0) < duration * 0.9)
      throw new BadRequestError(
        "Watch at least 90% of the video before completing this lesson",
      );
  } else if (
    ["video", "document", "text", "slide", "link", "embed"].includes(type)
  ) {
    if (!progress?.review_acknowledged)
      throw new BadRequestError(
        "Confirm that you reviewed this resource before completing the lesson",
      );
  }
}
