import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  ClipboardCheck,
  AlertTriangle,
  Loader2,
  Play,
  RotateCcw,
  Users,
  CheckCircle,
  Clock,
  Target,
  Plus,
  X,
  ShieldCheck,
  FileText,
  BookOpen,
  HelpCircle,
  CalendarDays,
  Building2,
  Pencil,
  Trash2,
  Save,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import toast from "react-hot-toast";
import Pagination from "@/components/Pagination";
import {
  useMyCompliance,
  useComplianceDashboard,
  useComplianceRecords,
  useComplianceAssignments,
  useCreateComplianceAssignment,
  useUpdateComplianceAssignment,
  useDeactivateComplianceAssignment,
  useAcceptPolicy,
  usePolicyAcceptances,
  useCourses,
} from "@/api/hooks";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import { apiGet } from "@/api/client";
import { formatDate, formatPercent } from "@/lib/utils";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  org_admin: "Org Admin",
  hr_admin: "HR Admin",
  hr_manager: "HR Manager",
  manager: "Manager",
  employee: "Employee",
};

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "overdue", label: "Overdue" },
];

const COMPLIANCE_TYPE_MAP: Record<string, { icon: React.ComponentType<any>; label: string; color: string }> = {
  policy: { icon: ShieldCheck, label: "Policy", color: "bg-purple-100 text-purple-700" },
  training: { icon: BookOpen, label: "Training", color: "bg-blue-100 text-blue-700" },
  document_submission: { icon: FileText, label: "Document", color: "bg-amber-100 text-amber-700" },
  quiz: { icon: HelpCircle, label: "Quiz", color: "bg-teal-100 text-teal-700" },
};

function complianceTypeBadge(type: string | null | undefined, t: TFunction) {
  if (!type) return null;
  const ct = COMPLIANCE_TYPE_MAP[type];
  if (!ct) return null;
  const Icon = ct.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${ct.color}`}>
      <Icon className="h-3 w-3" />
      {t(`compliance.type.${type}`, { defaultValue: ct.label })}
    </span>
  );
}

function statusBadge(status: string, t: TFunction) {
  const map: Record<string, { bg: string; text: string; label: string }> = {
    not_started: { bg: "bg-gray-100", text: "text-gray-700", label: "Not Started" },
    in_progress: { bg: "bg-blue-100", text: "text-blue-700", label: "In Progress" },
    completed: { bg: "bg-green-100", text: "text-green-700", label: "Completed" },
    overdue: { bg: "bg-red-100", text: "text-red-700", label: "Overdue" },
  };
  const s = map[status] ?? map.not_started;
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>
      {t(`compliance.status.${status}`, { defaultValue: s.label })}
    </span>
  );
}

function deadlineIndicator(dueDate: string | undefined, status: string, t: TFunction) {
  if (!dueDate || status === "completed") return null;
  const now = dayjs();
  const due = dayjs(dueDate);
  const daysLeft = due.diff(now, "day");

  if (daysLeft < 0) {
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-red-600">
        <AlertTriangle className="h-3 w-3" />
        {t("compliance.daysOverdue", { days: Math.abs(daysLeft) })}
      </span>
    );
  }
  if (daysLeft <= 3) {
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-orange-600">
        <Clock className="h-3 w-3" />
        {t("compliance.daysLeft", { days: daysLeft })}
      </span>
    );
  }
  if (daysLeft <= 7) {
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-amber-600">
        <Clock className="h-3 w-3" />
        {t("compliance.daysLeft", { days: daysLeft })}
      </span>
    );
  }
  return (
    <span className="text-xs text-gray-500">
      {t("compliance.daysLeft", { days: daysLeft })}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<any>;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${color}`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

/* ── Assignment Modal (create or edit) ──────────────────────────────────── */
function AssignmentModal({
  onClose,
  assignment,
}: {
  onClose: () => void;
  assignment?: any;
}) {
  const { t } = useTranslation();
  const isEdit = !!assignment;
  const { data: coursesRes } = useCourses({ limit: 100 });
  const createAssignment = useCreateComplianceAssignment();
  const updateAssignment = useUpdateComplianceAssignment();

  const complianceCourses = (coursesRes?.data ?? []).filter(
    (c: any) => c.isCompliance ?? c.is_compliance
  );

  const [form, setForm] = useState({
    name: assignment?.name ?? "",
    course_id: assignment?.courseId ?? assignment?.course_id ?? "",
    assigned_to_type: (assignment?.assignedToType ?? assignment?.assigned_to_type ?? "all") as string,
    due_date: assignment?.dueDate ?? assignment?.due_date
      ? dayjs(assignment.dueDate ?? assignment.due_date).format("YYYY-MM-DD")
      : "",
    description: assignment?.description ?? "",
  });

  // For "By Department" / "By Role", the user must pick which ids/roles.
  const [facets, setFacets] = useState<{
    departments: { id: number; count: number }[];
    roles: { role: string; count: number }[];
  }>({ departments: [], roles: [] });
  const [selectedIds, setSelectedIds] = useState<(number | string)[]>([]);
  // BUG-11: per-field inline validation errors (previously a blank submit gave
  // no visible feedback beyond an easily-missed toast).
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isEdit) return; // assignment target is immutable once created
    apiGet<typeof facets>("/users/facets")
      .then((res) => {
        if (res.success && res.data) setFacets(res.data);
      })
      .catch(() => {});
  }, [isEdit]);

  // Reset the picked ids whenever the assignment-type changes.
  useEffect(() => {
    setSelectedIds([]);
  }, [form.assigned_to_type]);

  const toggleId = (id: number | string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const pending = createAssignment.isPending || updateAssignment.isPending;

  const needsIds = form.assigned_to_type === "department" || form.assigned_to_type === "role";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const submitted = new FormData(e.currentTarget as HTMLFormElement);
    const submittedDueDate = submitted.get("due_date");
    const dueDate =
      (typeof submittedDueDate === "string" ? submittedDueDate.trim() : "") ||
      form.due_date.trim();
    // BUG-11: collect per-field errors and show them inline so a blank submit
    // gives clear feedback instead of appearing to do nothing.
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = t("compliance.errName");
    if (!form.course_id) nextErrors.course_id = t("compliance.errCourse");
    if (!dueDate) nextErrors.due_date = t("compliance.errDueDate");
    if (!isEdit && needsIds && selectedIds.length === 0) {
      nextErrors.selectedIds =
        form.assigned_to_type === "department"
          ? t("compliance.errDepartment")
          : t("compliance.errRole");
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      if (isEdit) {
        await updateAssignment.mutateAsync({
          id: assignment.id,
          name: form.name,
          due_date: dueDate,
          description: form.description || undefined,
        });
        toast.success(t("compliance.updated"));
      } else {
        await createAssignment.mutateAsync({
          name: form.name,
          course_id: form.course_id,
          assigned_to_type: form.assigned_to_type,
          assigned_to_ids: needsIds ? selectedIds : [],
          due_date: dueDate,
          description: form.description || undefined,
        });
        toast.success(t("compliance.created"));
      }
      onClose();
    } catch {
      toast.error(isEdit ? t("compliance.updateFailed") : t("compliance.createFailed"));
    }
  };

  const inputCls =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        style={{ maxWidth: "560px" }}
        className="w-full rounded-2xl border border-gray-100 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-indigo-100 p-1.5">
              <ClipboardCheck className="h-4 w-4 text-indigo-600" />
            </div>
            <h3 className="text-base font-semibold text-gray-900">
              {isEdit ? t("compliance.editTitle") : t("compliance.createTitle")}
            </h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-6 py-5">

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              {t("compliance.assignmentName")} <span className="text-red-500">*</span>
            </label>
            <input
              aria-label={t("compliance.assignmentName")}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className={inputCls}
              placeholder={t("compliance.assignmentNamePlaceholder")}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              {t("compliance.complianceCourse")} <span className="text-red-500">*</span>
            </label>
            <select
              aria-label={t("compliance.complianceCourse")}
              value={form.course_id}
              onChange={(e) => setForm((p) => ({ ...p, course_id: e.target.value }))}
              className={`${inputCls} ${isEdit ? "cursor-not-allowed bg-gray-100 text-gray-500" : ""}`}
              disabled={isEdit}
            >
              <option value="">{t("compliance.selectCourse")}</option>
              {complianceCourses.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.title} {complianceTypeBadge(c.complianceType ?? c.compliance_type, t) ? `(${(c.complianceType ?? c.compliance_type)})` : ""}
                </option>
              ))}
            </select>
            {errors.course_id && <p className="mt-1 text-xs text-red-600">{errors.course_id}</p>}
            {isEdit ? (
              <p className="mt-1 text-xs text-gray-500">
                {t("compliance.courseLocked")}
              </p>
            ) : complianceCourses.length === 0 ? (
              <p className="mt-1 text-xs text-amber-600">
                {t("compliance.noComplianceCourses")}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                {t("compliance.assignTo")} <span className="text-red-500">*</span>
              </label>
              <select
                aria-label={t("compliance.assignTo")}
                value={form.assigned_to_type}
                onChange={(e) => setForm((p) => ({ ...p, assigned_to_type: e.target.value }))}
                className={`${inputCls} ${isEdit ? "cursor-not-allowed bg-gray-100 text-gray-500" : ""}`}
                disabled={isEdit}
              >
                <option value="all">{t("compliance.allEmployees")}</option>
                <option value="department">{t("compliance.byDepartment")}</option>
                <option value="role">{t("compliance.byRole")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                {t("compliance.colDueDate")} <span className="text-red-500">*</span>
              </label>
              <input
                aria-label={t("compliance.colDueDate")}
                type="date"
                name="due_date"
                value={form.due_date}
                onInput={(e) => {
                  const value = (e.currentTarget as HTMLInputElement).value;
                  setForm((p) => ({ ...p, due_date: value }));
                  if (value) setErrors((current) => ({ ...current, due_date: "" }));
                }}
                onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))}
                className={inputCls}
                min={dayjs().format("YYYY-MM-DD")}
              />
              {errors.due_date && <p className="mt-1 text-xs text-red-600">{errors.due_date}</p>}
            </div>
          </div>

          {/* Department / Role picker — required for those assignment types */}
          {!isEdit && needsIds && (
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                {form.assigned_to_type === "department" ? t("compliance.departmentsLabel") : t("compliance.rolesLabel")}{" "}
                <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
                {form.assigned_to_type === "department"
                  ? (facets.departments.length === 0 ? (
                      <span className="text-xs text-gray-400">{t("compliance.noDepartments")}</span>
                    ) : (
                      facets.departments.map((d) => {
                        const active = selectedIds.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => toggleId(d.id)}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                              active
                                ? "border-indigo-500 bg-indigo-500 text-white"
                                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
                            }`}
                          >
                            {t("compliance.deptChip", { id: d.id })} ({d.count})
                          </button>
                        );
                      })
                    ))
                  : facets.roles.length === 0 ? (
                      <span className="text-xs text-gray-400">{t("compliance.noRoles")}</span>
                    ) : (
                      facets.roles.map((r) => {
                        const active = selectedIds.includes(r.role);
                        return (
                          <button
                            key={r.role}
                            type="button"
                            onClick={() => toggleId(r.role)}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                              active
                                ? "border-indigo-500 bg-indigo-500 text-white"
                                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
                            }`}
                          >
                            {t(`roles.${r.role}`, { defaultValue: ROLE_LABELS[r.role] ?? r.role })} ({r.count})
                          </button>
                        );
                      })
                    )}
              </div>
              {errors.selectedIds && <p className="mt-1 text-xs text-red-600">{errors.selectedIds}</p>}
              <p className="mt-1 text-xs text-gray-400">
                {t("compliance.recordsCreatedHint", {
                  target:
                    form.assigned_to_type === "department"
                      ? t("compliance.departmentsLower")
                      : t("compliance.rolesLower"),
                })}
              </p>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">{t("compliance.description")}</label>
            <textarea
              aria-label={t("compliance.description")}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className={`${inputCls} resize-y`}
              rows={2}
              placeholder={t("compliance.descriptionPlaceholder")}
            />
          </div>

          <div className="-mx-6 -mb-5 mt-5 flex justify-end gap-3 rounded-b-2xl border-t border-gray-100 bg-gray-50 px-6 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isEdit ? (
                <Save className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {isEdit ? t("compliance.saveChanges") : t("compliance.createAssignment")}
            </button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}

/* ── Delete Assignment Confirm Dialog ───────────────────────────────────── */
function DeleteAssignmentDialog({
  assignment,
  isPending,
  onCancel,
  onConfirm,
}: {
  assignment: any;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={isPending ? undefined : onCancel}
    >
      <div
        style={{ maxWidth: "440px" }}
        className="w-full rounded-2xl border border-gray-100 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
            <Trash2 className="h-6 w-6 text-red-600" />
          </div>
          <h3 className="text-base font-semibold text-gray-900">{t("compliance.deactivateTitle")}</h3>
          <p className="mt-2 text-sm text-gray-600">
            {t("compliance.deactivateConfirm1")}{" "}
            <span className="font-medium text-gray-900">&quot;{assignment.name}&quot;</span>
            {t("compliance.deactivateConfirm2")}
          </p>
        </div>
        <div className="mt-5 flex justify-end gap-3 rounded-b-2xl border-t border-gray-100 bg-gray-50 px-6 py-3">
          <button
            onClick={onCancel}
            disabled={isPending}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={onConfirm}
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {t("compliance.deactivate")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Admin Compliance Dashboard
// ---------------------------------------------------------------------------
function AdminComplianceDashboard() {
  const { t } = useTranslation();
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [dueDateFilter, setDueDateFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [employees, setEmployees] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editAssignment, setEditAssignment] = useState<any | null>(null);
  const [deleteAssignment, setDeleteAssignment] = useState<any | null>(null);
  const [recordsPage, setRecordsPage] = useState(1);
  const [recordsPageSize, setRecordsPageSize] = useState(10);
  const { data: coursesData } = useCourses({ limit: 100 });
  const complianceCourses = (coursesData?.data ?? []).filter((course: any) => course.isCompliance ?? course.is_compliance);
  useEffect(() => {
    apiGet<{ items: any[] }>("/users/search", { page: 1, page_size: 100, includeSelf: 1 })
      .then((response) => setEmployees(response.data?.items ?? []))
      .catch(() => setEmployees([]));
  }, []);
  const { data: dashboardData, isLoading: dashLoading } = useComplianceDashboard();
  const recordParams = {
    page: recordsPage,
    limit: recordsPageSize,
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(employeeFilter !== "all" ? { user_id: employeeFilter } : {}),
    ...(courseFilter !== "all" ? { course_id: courseFilter } : {}),
    ...(dueDateFilter ? { due_date: dueDateFilter } : {}),
    ...(typeFilter !== "all" ? { compliance_type: typeFilter } : {}),
  };
  const { data: recordsData, isLoading: recordsLoading } = useComplianceRecords(recordParams);
  const { data: assignmentsData } = useComplianceAssignments();
  const deactivateAssignment = useDeactivateComplianceAssignment();

  const dashboard = dashboardData?.data as any;
  const records: any[] = recordsData?.data ?? [];
  const recordsTotal = recordsData?.meta?.total ?? records.length;
  const assignments: any[] = assignmentsData?.data ?? [];
  const isLoading = dashLoading || recordsLoading;

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  const safePct = (num: number, den: number) =>
    den > 0 ? Math.round((num / den) * 100) : 0;

  const stats = [
    {
      icon: ClipboardCheck,
      label: t("compliance.stats.totalAssignments"),
      value: dashboard?.total_assignments ?? 0,
      color: "bg-indigo-500",
    },
    {
      icon: Target,
      label: t("compliance.stats.completionRate"),
      value: formatPercent(dashboard?.completion_rate ?? 0),
      color: "bg-green-500",
    },
    {
      icon: AlertTriangle,
      label: t("compliance.stats.overdue"),
      value: dashboard?.overdue ?? 0,
      color: "bg-red-500",
    },
    {
      icon: Users,
      label: t("compliance.stats.totalRecords"),
      value: dashboard?.total_records ?? 0,
      color: "bg-cyan-500",
    },
  ];

  const deptBreakdown: any[] = dashboard?.by_department ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="h-7 w-7 text-brand-600" />
          <h1 className="text-2xl font-bold text-gray-900">{t("compliance.dashboardTitle")}</h1>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition"
        >
          <Plus className="h-4 w-4" />
          {t("compliance.newAssignment")}
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* Status breakdown */}
      {dashboard && (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm text-center">
            <p className="text-2xl font-bold text-green-600">{dashboard.completed ?? 0}</p>
            <p className="text-xs text-gray-500">{t("compliance.status.completed")}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm text-center">
            <p className="text-2xl font-bold text-blue-600">{dashboard.in_progress ?? 0}</p>
            <p className="text-xs text-gray-500">{t("compliance.status.in_progress")}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm text-center">
            <p className="text-2xl font-bold text-gray-600">{dashboard.not_started ?? 0}</p>
            <p className="text-xs text-gray-500">{t("compliance.status.not_started")}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm text-center">
            <p className="text-2xl font-bold text-red-600">{dashboard.overdue ?? 0}</p>
            <p className="text-xs text-gray-500">{t("compliance.status.overdue")}</p>
          </div>
        </div>
      )}

      {/* Department Breakdown */}
      {deptBreakdown.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Building2 className="h-5 w-5 text-gray-400" />
            {t("compliance.departmentBreakdown")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {deptBreakdown.map((dept: any, i: number) => {
              const total = Number(dept.total) || 0;
              const completed = Number(dept.completed) || 0;
              const overdue = Number(dept.overdue) || 0;
              const pct = safePct(completed, total);
              return (
                <div key={dept.department_id ?? i} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                  <p className="text-sm font-medium text-gray-800">
                    {t("compliance.deptNumber", { id: dept.department_id ?? t("compliance.unknown") })}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">
                      <div
                        className="h-full rounded-full bg-green-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-gray-600">{formatPercent(pct)}</span>
                  </div>
                  <div className="mt-1 flex gap-3 text-xs text-gray-500">
                    <span>{t("compliance.deptDone", { completed, total })}</span>
                    {overdue > 0 && <span className="text-red-500">{t("compliance.overdueCount", { n: overdue })}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Assignments List */}
      {assignments.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
            <CalendarDays className="h-5 w-5 text-gray-400" />
            {t("compliance.activeAssignments")}
          </h2>
          <div className="space-y-2">
            {assignments.slice(0, 10).map((a: any) => {
              const assignType = a.assignedToType ?? a.assigned_to_type;
              return (
                <div key={a.id} className="group flex items-center justify-between rounded-lg border border-gray-100 px-4 py-3 hover:bg-gray-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-800">{a.name}</p>
                    <p className="text-xs text-gray-500">
                      {t("compliance.dueDate", { date: formatDate(a.dueDate ?? a.due_date) })}
                      {" \u00b7 "}
                      {assignType === "all" ? t("compliance.allEmployees") : assignType}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {deadlineIndicator(a.dueDate ?? a.due_date, "", t)}
                    <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                      <button
                        onClick={() => setEditAssignment(a)}
                        className="rounded p-1.5 text-gray-400 hover:bg-indigo-50 hover:text-indigo-600"
                        title={t("common.edit")}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeleteAssignment(a)}
                        className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                        title={t("common.delete")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Records Table */}
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-gray-900">{t("compliance.complianceRecords")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <select
          aria-label={t("compliance.statusFilterLabel", { defaultValue: "Filter compliance records by status" })}
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setRecordsPage(1); }}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(`compliance.statusFilter.${o.value}`, { defaultValue: o.label })}
            </option>
          ))}
        </select>
        <select aria-label={t("application.filterComplianceRecordsByEmployee")} value={employeeFilter} onChange={(e) => { setEmployeeFilter(e.target.value); setRecordsPage(1); }} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"><option value="all">{t("compliance.allEmployees")}</option>{employees.map((employee: any) => <option key={employee.id} value={employee.id}>{employee.first_name ?? employee.firstName} {employee.last_name ?? employee.lastName}</option>)}</select>
        <select aria-label={t("application.filterComplianceRecordsByCourse")} value={courseFilter} onChange={(e) => { setCourseFilter(e.target.value); setRecordsPage(1); }} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"><option value="all">{t("application.allCourses")}</option>{complianceCourses.map((course: any) => <option key={course.id} value={course.id}>{course.title}</option>)}</select>
        <input type="date" aria-label={t("application.filterComplianceRecordsByDueDate")} value={dueDateFilter} onChange={(e) => { setDueDateFilter(e.target.value); setRecordsPage(1); }} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm" />
        <select aria-label={t("application.filterComplianceRecordsByType")} value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setRecordsPage(1); }} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"><option value="all">{t("marketplace.type.all")}</option>{Object.entries(COMPLIANCE_TYPE_MAP).map(([value, option]) => <option key={value} value={value}>{t(`compliance.type.${value}`)}</option>)}</select>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
          <ClipboardCheck className="h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">{t("compliance.noRecords")}</h3>
          <p className="mt-1 text-sm text-gray-500">{t("compliance.noRecordsBody")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm" tabIndex={0} role="region" aria-label={t("application.complianceTableScrollHorizontallyToViewMoreColumns")}>
          <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">{t("application.swipeToViewMoreColumns")}</p>
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colEmployee")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colCourse")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colType")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("common.status")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colDueDate")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colProgress")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {records.map((record: any) => {
                const isOverdue = record.status === "overdue";
                return (
                  <tr key={record.id} className={isOverdue ? "bg-red-50" : "hover:bg-gray-50"}>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">
                      {record.user_name ?? record.userName ?? t("compliance.userFallback", { id: record.user_id })}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                      {record.course_title ?? record.courseName ?? "\u2014"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {complianceTypeBadge(record.compliance_type ?? record.complianceType, t)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {statusBadge(record.status, t)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      <div className="flex flex-col">
                        <span>
                          {record.due_date || record.dueDate
                            ? formatDate(record.due_date ?? record.dueDate)
                            : "\u2014"}
                        </span>
                        {deadlineIndicator(record.due_date ?? record.dueDate, record.status, t)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className={`h-full rounded-full ${
                              record.progress === 100
                                ? "bg-green-500"
                                : isOverdue
                                  ? "bg-red-500"
                                  : "bg-brand-500"
                            }`}
                            style={{ width: `${record.progress ?? 0}%` }}
                          />
                        </div>
                        <span className="text-xs">{formatPercent(record.progress ?? 0)}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        page={recordsPage}
        pageSize={recordsPageSize}
        total={recordsTotal}
        onPageChange={setRecordsPage}
        onPageSizeChange={(size) => { setRecordsPageSize(size); setRecordsPage(1); }}
      />

      {showCreateModal && <AssignmentModal onClose={() => setShowCreateModal(false)} />}
      {editAssignment && (
        <AssignmentModal
          assignment={editAssignment}
          onClose={() => setEditAssignment(null)}
        />
      )}
      {deleteAssignment && (
        <DeleteAssignmentDialog
          assignment={deleteAssignment}
          isPending={deactivateAssignment.isPending}
          onCancel={() => setDeleteAssignment(null)}
          onConfirm={async () => {
            try {
              await deactivateAssignment.mutateAsync(deleteAssignment.id);
              toast.success(t("compliance.assignmentDeactivated"));
              setDeleteAssignment(null);
            } catch {
              toast.error(t("compliance.deactivateFailed"));
            }
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Policy Acceptance Card — shown for policy-type compliance items
// ---------------------------------------------------------------------------
function PolicyAcceptanceCard({
  item,
  onAccepted,
}: {
  item: any;
  onAccepted: () => void;
}) {
  const { t } = useTranslation();
  const [agreed, setAgreed] = useState(false);
  const acceptPolicy = useAcceptPolicy();

  const handleAccept = async () => {
    if (!agreed) {
      toast.error(t("compliance.checkAgreement"));
      return;
    }
    try {
      await acceptPolicy.mutateAsync({
        course_id: item.courseId ?? item.course_id,
        enrollment_id: item.enrollmentId ?? item.enrollment_id,
      });
      toast.success(t("compliance.policyAccepted"));
      onAccepted();
    } catch {
      toast.error(t("compliance.acceptFailed"));
    }
  };

  return (
    <div className="rounded-xl border-2 border-purple-200 bg-purple-50/50 p-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-purple-100 p-2">
          <ShieldCheck className="h-5 w-5 text-purple-600" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-gray-900">
            {item.courseName ?? item.course_title ?? t("compliance.policyAgreement")}
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            {t("compliance.policyReviewPrompt")}
          </p>
          {(item.dueDate ?? item.due_date) && (
            <p className="mt-1 text-xs text-gray-500">
              {t("compliance.dueBy", { date: formatDate(item.dueDate ?? item.due_date) })}
              {" \u00b7 "}
              {deadlineIndicator(item.dueDate ?? item.due_date, item.status, t)}
            </p>
          )}

          <div className="mt-4 flex items-start gap-2">
            <input
              type="checkbox"
              id={`agree-${item.id}`}
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            <label htmlFor={`agree-${item.id}`} className="text-sm text-gray-700">
              {t("compliance.agreementText")}
            </label>
          </div>

          <button
            onClick={handleAccept}
            disabled={!agreed || acceptPolicy.isPending}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-purple-700 disabled:opacity-50 transition"
          >
            {acceptPolicy.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle className="h-4 w-4" />
            )}
            {t("compliance.iAccept")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Employee Compliance View
// ---------------------------------------------------------------------------
function EmployeeComplianceView() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const params = { page, limit: pageSize, ...(statusFilter !== "all" ? { status: statusFilter } : {}) };
  const { data, isLoading, refetch } = useMyCompliance(params);
  const { data: acceptancesData } = usePolicyAcceptances();
  const items: any[] = data?.data ?? [];
  const total = data?.meta?.total ?? items.length;
  const acceptances: any[] = acceptancesData?.data ?? [];
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  // Separate policy items that need acceptance
  const acceptedCourseIds = new Set(
    acceptances.map((a: any) => a.courseId ?? a.course_id)
  );

  // Quick stats for the employee
  const totalItems = items.length;
  const completedItems = items.filter((i: any) => i.status === "completed").length;
  const overdueItems = items.filter((i: any) => i.status === "overdue").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="h-7 w-7 text-brand-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t("compliance.trainingTitle")}</h1>
            <p className="text-sm text-gray-500">
              {t("compliance.completedCount", { completed: completedItems, total: totalItems })}
              {overdueItems > 0 && (
                <span className="ml-2 text-red-500 font-medium">{t("compliance.overdueCount", { n: overdueItems })}</span>
              )}
            </p>
          </div>
        </div>

        <select
          aria-label={t("compliance.statusFilterLabel", { defaultValue: "Filter my compliance training by status" })}
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(`compliance.statusFilter.${o.value}`, { defaultValue: o.label })}
            </option>
          ))}
        </select>
      </div>

      {/* Policy acceptance cards — shown prominently at the top */}
      {items
        .filter((item: any) => {
          const ct = item.complianceType ?? item.compliance_type;
          const cid = item.courseId ?? item.course_id;
          return ct === "policy" && item.status !== "completed" && !acceptedCourseIds.has(cid);
        })
        .map((item: any) => (
          <PolicyAcceptanceCard key={item.id} item={item} onAccepted={() => refetch()} />
        ))}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
          <ClipboardCheck className="h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">{t("compliance.noAssignments")}</h3>
          <p className="mt-1 text-sm text-gray-500">{t("compliance.noAssignmentsBody")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm" tabIndex={0} role="region" aria-label={t("application.complianceTableScrollHorizontallyToViewMoreColumns")}>
          <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">{t("application.swipeToViewMoreColumns")}</p>
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colCourse")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colType")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("common.status")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colDueDate")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colProgress")}
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t("compliance.colAction")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {items.map((item: any) => {
                const isOverdue = item.status === "overdue";
                const ct = item.complianceType ?? item.compliance_type;
                const cid = item.courseId ?? item.course_id;
                const isPolicyPending = ct === "policy" && item.status !== "completed" && !acceptedCourseIds.has(cid);
                return (
                  <tr
                    key={item.id}
                    className={isOverdue ? "bg-red-50" : "hover:bg-gray-50"}
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">
                      {item.courseName ?? item.course_title ?? t("compliance.courseFallback")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {complianceTypeBadge(ct, t)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {statusBadge(item.status, t)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      <div className="flex flex-col">
                        <span>{formatDate(item.dueDate ?? item.due_date)}</span>
                        {deadlineIndicator(item.dueDate ?? item.due_date, item.status, t)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className={`h-full rounded-full ${
                              item.progress === 100
                                ? "bg-green-500"
                                : isOverdue
                                  ? "bg-red-500"
                                  : "bg-brand-500"
                            }`}
                            style={{ width: `${item.progress ?? 0}%` }}
                          />
                        </div>
                        <span className="text-xs">{formatPercent(item.progress ?? 0)}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                      {item.status === "completed" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-green-600">
                          <CheckCircle className="h-3.5 w-3.5" /> {t("compliance.done")}
                        </span>
                      ) : isPolicyPending ? (
                        <span className="text-xs text-purple-600 font-medium">{t("compliance.seeAbove")}</span>
                      ) : (
                        <button
                          onClick={() => navigate(`/courses/${cid}`)}
                          className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 transition"
                        >
                          {item.status === "not_started" ? (
                            <>
                              <Play className="h-3.5 w-3.5" /> {t("compliance.start")}
                            </>
                          ) : (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" /> {t("compliance.continue")}
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main export — shows admin dashboard or employee view based on role
// ---------------------------------------------------------------------------
export default function CompliancePage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminRole(user?.role);
  const [searchParams] = useSearchParams();
  // ?view=my forces the personal view even for admins — used by the
  // "My Compliance" menu item in the sidebar.
  const viewMode = searchParams.get("view");

  if (isAdmin && viewMode !== "my") {
    return <AdminComplianceDashboard />;
  }

  return <EmployeeComplianceView />;
}
