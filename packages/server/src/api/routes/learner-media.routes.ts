import { Router } from "express";
import jwt from "jsonwebtoken";
import path from "node:path";
import { promises as fs } from "node:fs";
import { createHmac } from "node:crypto";
import { config } from "../../config";
import { getKnex } from "../../db/adapters/knex.adapter";
import { authenticate } from "../middleware/auth.middleware";
import { NotFoundError, ForbiddenError } from "../../utils/errors";

const router = Router();
// A media grant must never be accepted as a normal API bearer token.
const mediaSecret = createHmac("sha256", config.jwt.secret)
  .update("lms-lesson-media-v1")
  .digest("hex");
async function boundLesson(
  org: number,
  user: number,
  enrollment: string,
  lesson: string,
) {
  const result = await getKnex()("lessons as l")
    .join("course_modules as m", "m.id", "l.module_id")
    .join("enrollments as e", "e.course_id", "m.course_id")
    .where({
      "l.id": lesson,
      "e.id": enrollment,
      "e.org_id": org,
      "e.user_id": user,
    })
    .whereNot("e.status", "dropped")
    .select("l.*")
    .first();
  if (!result) throw new NotFoundError("Lesson");
  return result;
}

router.get("/:enrollment/:lesson", authenticate, async (req, res, next) => {
  try {
    const org = req.user!.empcloudOrgId;
    const user = req.user!.empcloudUserId;
    const lesson = await boundLesson(
      org,
      user,
      req.params.enrollment,
      req.params.lesson,
    );
    const urls: Record<string, string | null> = {};
    for (const kind of ["content", "captions"] as const) {
      const url = lesson[kind === "content" ? "content_url" : "captions_url"];
      if (!url) {
        urls[kind] = null;
        continue;
      }
      if (!url.startsWith("/uploads/")) {
        urls[kind] = /^https?:\/\//i.test(url) ? url : null;
        continue;
      }
      const token = jwt.sign(
        {
          purpose: "lesson-media",
          org,
          user,
          enrollment: req.params.enrollment,
          lesson: req.params.lesson,
          kind,
        },
        mediaSecret,
        { algorithm: "HS256", expiresIn: "1h" },
      );
      urls[kind] =
        `/api/v1/learner-media/file?token=${encodeURIComponent(token)}`;
    }
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ success: true, data: urls });
  } catch (error) {
    next(error);
  }
});

router.get("/file", async (req, res, next) => {
  try {
    let grant: any;
    try {
      grant = jwt.verify(String(req.query.token || ""), mediaSecret, {
        algorithms: ["HS256"],
      });
    } catch {
      throw new ForbiddenError("Media access expired. Reopen the lesson.");
    }
    if (
      grant.purpose !== "lesson-media" ||
      !["content", "captions"].includes(grant.kind)
    )
      throw new ForbiddenError("Invalid media grant");
    const lesson = await boundLesson(
      grant.org,
      grant.user,
      grant.enrollment,
      grant.lesson,
    );
    const url =
      lesson[grant.kind === "content" ? "content_url" : "captions_url"];
    const prefix = `/uploads/videos/${grant.org}/`;
    const documentPrefix = `/uploads/documents/${grant.org}/`;
    if (
      !url ||
      !(
        url.startsWith(prefix) ||
        (grant.kind === "content" && url.startsWith(documentPrefix))
      )
    )
      throw new ForbiddenError("Invalid media path");
    const root = await fs.realpath(path.resolve(config.upload.uploadDir));
    const file = await fs.realpath(
      path.resolve(root, url.slice("/uploads/".length)),
    );
    const orgRoot = path.resolve(
      root,
      url.startsWith(prefix) ? "videos" : "documents",
      String(grant.org),
    );
    const relative = path.relative(orgRoot, file);
    if (relative.startsWith("..") || path.isAbsolute(relative))
      throw new ForbiddenError("Invalid media path");
    const extension = path.extname(file).toLowerCase();
    if (
      !(
        grant.kind === "captions"
          ? [".vtt"]
          : [".mp4", ".webm", ".ogg", ".mov", ".pdf"]
      ).includes(extension)
    )
      throw new ForbiddenError("Unsupported media format");
    if (grant.kind === "captions") res.type("text/vtt");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.sendFile(file, { cacheControl: false }, (error) => {
      if (error) next(error);
    });
  } catch (error) {
    next(error);
  }
});

export { router as learnerMediaRoutes };
