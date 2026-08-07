// ============================================================================
// COMPLIANCE ROUTES
// /api/v1/compliance
// ============================================================================

import { Router, Request, Response, NextFunction } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware";
import * as complianceService from "../../services/compliance/compliance.service";
import { sendSuccess, sendPaginated } from "../../utils/response";

const router = Router();

// All routes require authentication
router.use(authenticate);

// ---- Aliases (resolve before parameterized routes) ----

// GET /compliance/my — alias for /compliance/records/my (#895)
router.get(
  "/my",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const userId = req.user!.empcloudUserId;
      const { page, limit, status } = req.query;

      const result = await complianceService.getUserComplianceRecords(
        orgId,
        userId,
        {
          page: page ? Number(page) : undefined,
          limit: limit ? Number(limit) : undefined,
          status: status as string | undefined,
        }
      );

      sendPaginated(res, result.data, result.total, result.page, result.limit);
    } catch (err) {
      next(err);
    }
  }
);

// GET /compliance/overdue — overdue compliance records (#896)
router.get(
  "/overdue",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const { page, limit } = req.query;

      const result = await complianceService.getComplianceRecords(orgId, {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        status: "overdue",
      });

      sendPaginated(res, result.data, result.total, result.page, result.limit);
    } catch (err) {
      next(err);
    }
  }
);

// ---- Assignments ----

// GET /compliance/assignments — list assignments (hr_admin+)
router.get(
  "/assignments",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const { page, limit, is_active, course_id } = req.query;

      const result = await complianceService.listAssignments(orgId, {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        is_active: is_active !== undefined ? is_active === "true" : undefined,
        course_id: course_id as string,
      });

      sendPaginated(res, result.data, result.total, result.page, result.limit);
    } catch (err) {
      next(err);
    }
  }
);

// GET /compliance/assignments/:id — get assignment (hr_admin+)
router.get(
  "/assignments/:id",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const assignment = await complianceService.getAssignment(
        orgId,
        req.params.id
      );
      sendSuccess(res, assignment);
    } catch (err) {
      next(err);
    }
  }
);

// POST /compliance/assignments — create assignment (hr_admin+)
router.post(
  "/assignments",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const userId = req.user!.empcloudUserId;
      const assignment = await complianceService.createAssignment(
        orgId,
        userId,
        req.body
      );
      sendSuccess(res, assignment, 201);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /compliance/assignments/:id — update assignment (hr_admin+)
router.put(
  "/assignments/:id",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const assignment = await complianceService.updateAssignment(
        orgId,
        req.params.id,
        req.body
      );
      sendSuccess(res, assignment);
    } catch (err) {
      next(err);
    }
  }
);

// POST /compliance/assignments/:id/deactivate — deactivate assignment (hr_admin+)
router.post(
  "/assignments/:id/deactivate",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const assignment = await complianceService.deactivateAssignment(
        orgId,
        req.params.id
      );
      sendSuccess(res, assignment);
    } catch (err) {
      next(err);
    }
  }
);

// ---- Records ----

// GET /compliance/records/my — current user's compliance records
// Must be defined before /records/:id to avoid route conflict
router.get(
  "/records/my",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const userId = req.user!.empcloudUserId;
      const { page, limit, status } = req.query;

      const result = await complianceService.getUserComplianceRecords(
        orgId,
        userId,
        {
          page: page ? Number(page) : undefined,
          limit: limit ? Number(limit) : undefined,
          status: status as string | undefined,
        }
      );

      sendPaginated(res, result.data, result.total, result.page, result.limit);
    } catch (err) {
      next(err);
    }
  }
);

// GET /compliance/records — list records (hr_admin+)
router.get(
  "/records",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const { page, limit, status, user_id, assignment_id, course_id, due_date, compliance_type } =
        req.query;

      const result = await complianceService.getComplianceRecords(orgId, {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        status: status as string,
        user_id: user_id ? Number(user_id) : undefined,
        assignment_id: assignment_id as string,
        course_id: course_id as string,
        due_date: due_date as string,
        compliance_type: compliance_type as string,
      });

      sendPaginated(res, result.data, result.total, result.page, result.limit);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /compliance/records/:id/status — update record status (hr_admin+)
router.put(
  "/records/:id/status",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const { status } = req.body;
      const record = await complianceService.updateComplianceStatus(
        orgId,
        req.params.id,
        status
      );
      sendSuccess(res, record);
    } catch (err) {
      next(err);
    }
  }
);

// ---- Policy Acceptance ----

// POST /compliance/policy-accept — employee accepts a policy
router.post(
  "/policy-accept",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const userId = req.user!.empcloudUserId;
      const acceptance = await complianceService.acceptPolicy(orgId, userId, {
        ...req.body,
        ip_address: req.ip || req.headers["x-forwarded-for"] as string,
        user_agent: req.headers["user-agent"],
      });
      sendSuccess(res, acceptance, 201);
    } catch (err) {
      next(err);
    }
  }
);

// GET /compliance/policy-acceptances — get current user's policy acceptances
router.get(
  "/policy-acceptances",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const userId = req.user!.empcloudUserId;
      const courseId = req.query.course_id as string | undefined;
      const acceptances = await complianceService.getUserPolicyAcceptances(
        orgId,
        userId,
        courseId
      );
      sendSuccess(res, acceptances);
    } catch (err) {
      next(err);
    }
  }
);

// ---- Dashboard ----

// GET /compliance/dashboard — compliance dashboard (hr_admin+)
router.get(
  "/dashboard",
  authorize("super_admin", "org_admin", "hr_admin"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.user!.empcloudOrgId;
      const dashboard = await complianceService.getComplianceDashboard(orgId);
      sendSuccess(res, dashboard);
    } catch (err) {
      next(err);
    }
  }
);

export { router as complianceRoutes };
