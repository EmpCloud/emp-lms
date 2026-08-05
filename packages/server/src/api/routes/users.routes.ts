// ============================================================================
// USERS ROUTES
// GET /users/search — org-scoped employee lookup for pickers (instructor,
// attendees). Reads the shared empcloud users table; excludes the caller.
// ============================================================================

import { Router, Request, Response, NextFunction } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { getEmpCloudDB } from "../../db/empcloud";
import { sendSuccess } from "../../utils/response";

const router = Router();

router.use(authenticate);

router.get(
  "/count",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const callerId = req.user!.empcloudUserId;
      const q = String(req.query.q ?? "").trim();
      const includeSelf = req.query.includeSelf === "1";
      let query = getEmpCloudDB()("users").where({ organization_id: orgId, status: 1 });
      if (!includeSelf) query = query.whereNot("id", callerId);
      if (q) {
        query = query.andWhere((qb) => {
          qb.where("first_name", "like", `%${q}%`)
            .orWhere("last_name", "like", `%${q}%`)
            .orWhere("email", "like", `%${q}%`)
            .orWhereRaw("CONCAT_WS(' ', first_name, last_name) LIKE ?", [`%${q}%`]);
        });
      }
      const row = await query.count<{ total: number }>("id as total").first();
      sendSuccess(res, { total: Number(row?.total ?? 0) });
    } catch (err) {
      next(err);
    }
  }
);

// GET /users/search?q=&limit=20 — admin-only: its consumers (instructor and
// attendee pickers) are admin flows, and it exposes the org's email directory.
router.get(
  "/search",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.empcloudOrgId;
    const callerId = req.user!.empcloudUserId;
    const q = String(req.query.q ?? "").trim();
    const limitRaw = Number(req.query.page_size ?? req.query.limit);
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 20;
    const pageRaw = Number(req.query.page);
    const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    // includeSelf=1 keeps the caller in results (e.g. assigning yourself
    // as a session instructor); pickers for "other people" omit it.
    const includeSelf = req.query.includeSelf === "1";

    const db = getEmpCloudDB();
    let query = db("users").where({ organization_id: orgId, status: 1 });

    if (!includeSelf) query = query.whereNot("id", callerId);

    if (q) {
      query = query.andWhere((qb) => {
        qb.where("first_name", "like", `%${q}%`)
          .orWhere("last_name", "like", `%${q}%`)
          .orWhere("email", "like", `%${q}%`)
          .orWhereRaw("CONCAT_WS(' ', first_name, last_name) LIKE ?", [`%${q}%`]);
      });
    }

    const [countRow, users] = await Promise.all([
      query.clone().clearSelect().clearOrder().count<{ total: number }>("id as total").first(),
      query.clone()
        .select("id", "first_name", "last_name", "email", "designation", "role")
        .orderBy("first_name", "asc")
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    const total = Number(countRow?.total ?? 0);
    sendSuccess(res, {
      items: users,
      total,
      page,
      page_size: limit,
      total_pages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
  }
);

// GET /users/facets — distinct departments + roles in the org, for the
// compliance "Assign To: By Department / By Role" pickers. There is no
// departments name table, so departments are returned as {id, count}.
router.get(
  "/facets",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const db = getEmpCloudDB();

      const deptRows = await db("users")
        .where({ organization_id: orgId, status: 1 })
        .whereNotNull("department_id")
        .select("department_id")
        .count<{ department_id: number; count: number }[]>("id as count")
        .groupBy("department_id")
        .orderBy("department_id", "asc");

      const roleRows = await db("users")
        .where({ organization_id: orgId, status: 1 })
        .whereNotNull("role")
        .select("role")
        .count<{ role: string; count: number }[]>("id as count")
        .groupBy("role")
        .orderBy("role", "asc");

      sendSuccess(res, {
        departments: deptRows.map((d) => ({
          id: Number(d.department_id),
          count: Number(d.count),
        })),
        roles: roleRows.map((r) => ({ role: r.role, count: Number(r.count) })),
      });
    } catch (err) {
      next(err);
    }
  },
);

export { router as usersRoutes };
