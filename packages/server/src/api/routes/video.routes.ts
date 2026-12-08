// ============================================================================
// VIDEO ROUTES
// Video upload and management endpoints.
// ============================================================================

import { Router, Request, Response, NextFunction } from "express";
import * as videoService from "../../services/video/video.service";
import { sendSuccess } from "../../utils/response";
import { BadRequestError } from "../../utils/errors";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { uploadVideo as uploadVideoMiddleware } from "../middleware/upload.middleware";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { config } from "../../config";
import { z } from "zod";

const router = Router();

// All routes require authentication
router.use(authenticate);

router.post("/captions", authorize("super_admin", "org_admin", "hr_admin"), async (req, res, next) => {
  try {
    const { content } = z.object({ content: z.string().min(6).max(90000).refine((v) => /^\uFEFF?WEBVTT(?:\s|$)/.test(v), "A WebVTT file is required") }).parse(req.body);
    const org = req.user!.empcloudOrgId;
    const directory = path.resolve(config.upload.uploadDir, "videos", String(org));
    await fs.mkdir(directory, { recursive: true });
    const name = `${randomUUID()}.vtt`;
    await fs.writeFile(path.join(directory, name), content, "utf8");
    sendSuccess(res, { url: `/uploads/videos/${org}/${name}` }, 201);
  } catch (error) { next(error); }
});

// POST /video/upload — Upload video (hr_admin+)
router.post(
  "/upload",
  authorize("super_admin", "org_admin", "hr_admin"),
  uploadVideoMiddleware("videoFile"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;

      if (!req.file) {
        throw new BadRequestError("Video file is required.");
      }

      const result = await videoService.uploadVideo(orgId, req.file);
      sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /video/:videoPath — Delete video (hr_admin+)
router.delete(
  "/:videoPath",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const videoPath = req.params.videoPath;

      if (!videoPath) {
        throw new BadRequestError("Video path is required.");
      }

      await videoService.deleteVideo(orgId, videoPath);
      sendSuccess(res, { message: "Video deleted successfully." });
    } catch (err) {
      next(err);
    }
  }
);

export { router as videoRoutes };
