// ---------------------------------------------------------------------------
// Learning Paths — Catalog + Admin Builder (Phase 1)
//
// For all users: browse paths, filter by difficulty, search, enroll.
// For admins: create/edit paths, add/remove courses, publish.
// ---------------------------------------------------------------------------

import { useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Search,
  BookOpen,
  Clock,
  Route,
  Loader2,
  Plus,
  Play,
  CheckCircle2,
  AlertTriangle,
  Star,
  X,
  Trash2,
  GripVertical,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useLearningPaths,
  useCourses,
  useCreateLearningPath,
  useUpdateLearningPath,
  usePublishLearningPath,
  useDeleteLearningPath,
  usePermanentlyDeleteLearningPath,
  useAddCourseToPath,
  useRemoveCourseFromPath,
  useEnrollInPath,
  useLearningPath,
} from "@/api/hooks";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import PageQueryError from "@/components/PageQueryError";
import Pagination from "@/components/Pagination";

const DIFFICULTIES = ["All", "beginner", "intermediate", "advanced", "expert"] as const;

const difficultyColor: Record<string, string> = {
  beginner: "bg-green-100 text-green-700",
  intermediate: "bg-yellow-100 text-yellow-700",
  advanced: "bg-orange-100 text-orange-700",
  expert: "bg-red-100 text-red-700",
};

const statusColor: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  published: "bg-green-100 text-green-700",
  archived: "bg-red-100 text-red-600",
};

export default function LearningPathsPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminRole(user?.role);
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [showBuilder, setShowBuilder] = useState(isAdmin && searchParams.get("create") === "1");
  const [editingPath, setEditingPath] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data, isLoading, isError, error, refetch } = useLearningPaths();
  const enrollMutation = useEnrollInPath();
  const deleteMutation = usePermanentlyDeleteLearningPath();
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const openDelete = (path: any) => { setDeleteError(null); setDeleteTarget(path); };
  const confirmDelete = async () => {
    if (!deleteTarget || deleteMutation.isPending) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      setPage(1);
      toast.success(t("learningPaths.deleted", { defaultValue: "Learning path deleted" }));
    } catch (err: any) {
      setDeleteError(err?.response?.data?.error?.message || t("learningPaths.deleteFailed", { defaultValue: "Failed to delete learning path" }));
    }
  };

  const allPaths: any[] = data?.data ?? [];

  // Admins see all statuses; employees see only published
  const paths = useMemo(() => {
    let items = isAdmin ? allPaths : allPaths.filter((p) => p.status === "published");
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (p) => p.title?.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q),
      );
    }
    if (difficulty !== "All") {
      items = items.filter((p) => p.difficulty?.toLowerCase() === difficulty.toLowerCase());
    }
    return items;
  }, [allPaths, search, difficulty, isAdmin]);

  // /learning-paths list + detail are adapter endpoints → camelCase (snake fallback)
  const visiblePaths = paths.slice((page - 1) * pageSize, page * pageSize);
  const mandatory = visiblePaths.filter((p) => p.isMandatory ?? p.is_mandatory);
  const regular = visiblePaths.filter((p) => !(p.isMandatory ?? p.is_mandatory));

  const handleEnroll = async (pathId: string) => {
    try {
      await enrollMutation.mutateAsync(pathId);
      toast.success(t("learningPaths.enrolled"));
    } catch {
      toast.error(t("learningPaths.enrollFailed"));
    }
  };

  const openCreate = () => {
    setEditingPath(null);
    setShowBuilder(true);
  };

  const openEdit = (path: any) => {
    setEditingPath(path);
    setShowBuilder(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (isError) {
    return <PageQueryError title="Learning paths could not be loaded" error={error} onRetry={() => void refetch()} />;
  }

  return (
    <div>
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-path-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="delete-path-title" className="text-lg font-semibold">{t("learningPaths.deletePath", { defaultValue: "Delete learning path?" })}</h2>
            <p className="mt-3 text-sm text-gray-600">{t("learningPaths.deleteConfirmation", { title: deleteTarget.title, defaultValue: 'Permanently delete "{{title}}" and its path enrollment records? Courses will be kept. This cannot be undone.' })}</p>
            {deleteError && <p role="alert" className="mt-2 text-sm text-red-600">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <button autoFocus disabled={deleteMutation.isPending} onClick={() => setDeleteTarget(null)} className="rounded-lg border px-4 py-2 text-sm">{t("common.cancel")}</button>
              <button disabled={deleteMutation.isPending} onClick={confirmDelete} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm text-white disabled:opacity-50">
                {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}{t("common.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t("learningPaths.title")}</h1>
          <p className="text-gray-500 mt-1">
            {t("learningPaths.subtitle")}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> {t("learningPaths.createPath")}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t("learningPaths.searchPlaceholder")}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              onClick={() => { setDifficulty(d); setPage(1); }}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                difficulty === d
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {d === "All" ? t("common.all") : t(`learningPaths.difficulty.${d}`, { defaultValue: d })}
            </button>
          ))}
        </div>
      </div>

      {/* Mandatory paths */}
      {mandatory.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            <h2 className="text-sm font-semibold text-red-700 uppercase tracking-wide">
              {t("learningPaths.requiredPaths")}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {mandatory.map((path) => (
              <PathCard
                key={path.id}
                path={path}
                isAdmin={isAdmin}
                onEnroll={handleEnroll}
                onEdit={openEdit}
                onDelete={openDelete}
                enrollPending={enrollMutation.isPending}
                mandatory
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {regular.length === 0 && mandatory.length === 0 && (
        <div className="text-center py-20">
          <Route className="mx-auto h-12 w-12 text-gray-300 mb-4" />
          <p className="text-gray-500">
            {search || difficulty !== "All"
              ? t("learningPaths.noMatch")
              : t("learningPaths.noPaths")}
          </p>
          {isAdmin && !search && difficulty === "All" && (
            <button
              onClick={openCreate}
              className="mt-3 text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              {t("learningPaths.createFirst")}
            </button>
          )}
        </div>
      )}

      {/* Regular paths */}
      {regular.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {regular.map((path) => (
            <PathCard
              key={path.id}
              path={path}
              isAdmin={isAdmin}
              onEnroll={handleEnroll}
              onEdit={openEdit}
              onDelete={openDelete}
              enrollPending={enrollMutation.isPending}
            />
          ))}
        </div>
      )}

      <div className="mt-6">
        <Pagination page={page} pageSize={pageSize} total={paths.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
      </div>

      {/* Admin builder modal */}
      {showBuilder && (
        <PathBuilder
          path={editingPath}
          onClose={() => {
            setShowBuilder(false);
            setEditingPath(null);
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Path Card
// ---------------------------------------------------------------------------

function PathCard({
  path,
  isAdmin,
  onEnroll,
  onEdit,
  onDelete,
  enrollPending,
  mandatory,
}: {
  path: any;
  isAdmin: boolean;
  onEnroll: (id: string) => void;
  onEdit: (p: any) => void;
  onDelete: (p: any) => void;
  enrollPending: boolean;
  mandatory?: boolean;
}) {
  const { t } = useTranslation();
  const progress: number | null = path.progress ?? null;
  const isEnrolled = progress !== null;
  const isCompleted = progress !== null && progress >= 100;
  const courseCount = path.course_count ?? path.courses?.length ?? 0;
  const duration = path.estimated_duration_minutes ?? path.estimated_duration ?? path.total_duration;

  return (
    <div
      className={`bg-white border rounded-xl p-5 flex flex-col transition-shadow hover:shadow-md ${
        mandatory ? "border-red-200 ring-1 ring-red-100 dark:border-red-800/70 dark:ring-red-900/40" : "border-gray-200"
      }`}
    >
      {/* Badges */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {mandatory && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-600">
            <Star className="h-3 w-3" /> {t("learningPaths.required")}
          </span>
        )}
        {path.difficulty && (
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
              difficultyColor[path.difficulty.toLowerCase()] || "bg-gray-100 text-gray-600"
            }`}
          >
            {t(`learningPaths.difficulty.${path.difficulty.toLowerCase()}`, { defaultValue: path.difficulty })}
          </span>
        )}
        {isAdmin && path.status && (
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
              statusColor[path.status] || "bg-gray-100"
            }`}
          >
            {t(`learningPaths.status.${path.status}`, { defaultValue: path.status })}
          </span>
        )}
      </div>

      <h3 className="text-base font-semibold text-gray-900 line-clamp-2 mb-2">{path.title}</h3>
      <p className="text-sm text-gray-500 line-clamp-2 mb-4 flex-1">
        {path.description || t("learningPaths.noDescription")}
      </p>

      {/* Meta */}
      <div className="flex items-center gap-4 text-xs text-gray-500 mb-4">
        <span className="inline-flex items-center gap-1">
          <BookOpen className="h-3.5 w-3.5" /> {t("learningPaths.coursesCount", { count: courseCount })}
        </span>
        {duration != null && duration > 0 && (
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />{" "}
            {duration >= 60 ? `${Math.round(duration / 60)}h` : `${duration}m`}
          </span>
        )}
      </div>

      {/* Progress */}
      {isEnrolled && (
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-gray-500">{isCompleted ? t("learningPaths.completed") : t("learningPaths.inProgress")}</span>
            <span className="font-semibold text-gray-900">{progress}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${isCompleted ? "bg-green-500" : "bg-blue-600"}`}
              style={{ width: `${Math.min(progress!, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 mt-auto">
        <Link
          to={`/learning-paths/${path.id}`}
          className="flex-1 text-center px-3 py-2 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50"
        >
          {isEnrolled ? (isCompleted ? t("learningPaths.review") : t("learningPaths.continue")) : t("learningPaths.viewDetails")}
        </Link>
        {!isEnrolled && (
          <button
            onClick={() => onEnroll(path.id)}
            disabled={enrollPending}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {enrollPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {t("learningPaths.enroll")}
          </button>
        )}
        {isAdmin && (
          <button
            onClick={() => onEdit(path)}
            className="px-3 py-2 text-sm text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            {t("learningPaths.edit")}
          </button>
        )}
        {isAdmin && (
          <button onClick={() => onDelete(path)} aria-label={t("learningPaths.deleteNamedPath", { title: path.title, defaultValue: 'Delete {{title}}' })} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
            <Trash2 className="h-4 w-4" />{t("common.delete")}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Path Builder (Create / Edit modal with 2-step flow)
// ---------------------------------------------------------------------------

function PathBuilder({ path, onClose }: { path: any; onClose: () => void }) {
  const { t } = useTranslation();
  const isNew = !path;
  const [title, setTitle] = useState(path?.title || "");
  const [description, setDescription] = useState(path?.description || "");
  const [difficulty, setDifficulty] = useState(path?.difficulty || "beginner");
  // detail/list endpoint returns camelCase isMandatory (snake fallback)
  const [isMandatory, setIsMandatory] = useState(path?.isMandatory ?? path?.is_mandatory ?? false);
  const [step, setStep] = useState<"details" | "courses">(isNew ? "details" : "courses");
  const [createdId, setCreatedId] = useState<string | null>(path?.id || null);
  const [showCoursePicker, setShowCoursePicker] = useState(false);

  const createMut = useCreateLearningPath();
  const updateMut = useUpdateLearningPath(createdId || "");
  const publishMut = usePublishLearningPath();
  const deleteMut = useDeleteLearningPath();

  // Fetch the path with its courses when we have an id
  const { data: freshPath } = useLearningPath(createdId || "");
  const pathCourses: any[] = freshPath?.data?.courses || path?.courses || [];
  const currentStatus = freshPath?.data?.status || path?.status;

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      if (createdId) {
        await updateMut.mutateAsync({ title, description, difficulty, is_mandatory: isMandatory });
        toast.success(t("learningPaths.pathUpdated"));
      } else {
        const res: any = await createMut.mutateAsync({ title, description, difficulty, is_mandatory: isMandatory });
        const newId = res?.data?.id || res?.id;
        setCreatedId(newId);
        toast.success(t("learningPaths.pathCreated"));
      }
      setStep("courses");
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || t("learningPaths.saveFailed"));
    }
  };

  const handlePublish = async () => {
    if (!createdId) return;
    try {
      await publishMut.mutateAsync(createdId);
      toast.success(t("learningPaths.pathPublished"));
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || t("learningPaths.publishNeedsCourse"));
    }
  };

  const handleDelete = async () => {
    if (!createdId || !confirm(t("learningPaths.confirmArchive"))) return;
    try {
      await deleteMut.mutateAsync(createdId);
      toast.success(t("learningPaths.pathArchived"));
      onClose();
    } catch {
      toast.error(t("learningPaths.archiveFailed"));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {isNew && !createdId ? t("learningPaths.createModalTitle") : t("learningPaths.editModalTitle")}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <button
                onClick={() => setStep("details")}
                className={`text-xs font-medium px-2 py-0.5 rounded ${step === "details" ? "bg-blue-100 text-blue-700" : "text-gray-400"}`}
              >
                {t("learningPaths.stepDetails")}
              </button>
              <span className="text-gray-300">→</span>
              <button
                onClick={() => createdId && setStep("courses")}
                className={`text-xs font-medium px-2 py-0.5 rounded ${step === "courses" ? "bg-blue-100 text-blue-700" : "text-gray-400"} ${!createdId ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                {t("learningPaths.stepCourses")}
              </button>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === "details" && (
            <form id="path-details-form" onSubmit={handleSaveDetails} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t("learningPaths.titleLabel")}</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("learningPaths.titlePlaceholder")}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t("learningPaths.descriptionLabel")}</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder={t("learningPaths.descriptionPlaceholder")}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t("learningPaths.difficultyLabel")}</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="beginner">{t("learningPaths.difficulty.beginner")}</option>
                    <option value="intermediate">{t("learningPaths.difficulty.intermediate")}</option>
                    <option value="advanced">{t("learningPaths.difficulty.advanced")}</option>
                    <option value="expert">{t("learningPaths.difficulty.expert")}</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isMandatory}
                      onChange={(e) => setIsMandatory(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    <span className="text-gray-700">{t("learningPaths.mandatory")}</span>
                  </label>
                </div>
              </div>
            </form>
          )}

          {step === "courses" && createdId && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">
                  {t("learningPaths.coursesInPath", { count: pathCourses.length })}
                </h3>
                <button
                  onClick={() => setShowCoursePicker(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50"
                >
                  <Plus className="h-3.5 w-3.5" /> {t("learningPaths.addCourse")}
                </button>
              </div>

              {pathCourses.length === 0 ? (
                <div className="text-center py-12 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                  <BookOpen className="mx-auto h-8 w-8 mb-2" />
                  <p className="text-sm">{t("learningPaths.noCoursesYet")}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pathCourses.map((course: any, idx: number) => (
                    <PathCourseRow
                      key={course.id || course.course_id}
                      course={course}
                      index={idx}
                      pathId={createdId}
                    />
                  ))}
                </div>
              )}

              {showCoursePicker && (
                <CoursePicker
                  pathId={createdId}
                  existingCourseIds={pathCourses.map((c: any) => c.id || c.course_id)}
                  onClose={() => setShowCoursePicker(false)}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50">
          <div>
            {createdId && (
              <button onClick={handleDelete} className="text-sm text-red-600 hover:text-red-700">
                {t("learningPaths.archivePath")}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-white">
              {createdId ? t("learningPaths.close") : t("common.cancel")}
            </button>
            {step === "details" && (
              <button
                type="submit"
                form="path-details-form"
                disabled={createMut.isPending || updateMut.isPending}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {(createMut.isPending || updateMut.isPending) && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {createdId ? t("learningPaths.saveChanges") : t("learningPaths.createContinue")}
              </button>
            )}
            {step === "courses" && createdId && currentStatus !== "published" && (
              <button
                onClick={handlePublish}
                disabled={publishMut.isPending || pathCourses.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {publishMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {t("learningPaths.publishPath")}
              </button>
            )}
            {step === "courses" && currentStatus === "published" && (
              <span className="inline-flex items-center gap-1.5 text-sm text-green-700">
                <CheckCircle2 className="h-4 w-4" /> {t("learningPaths.published")}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Path Course Row
// ---------------------------------------------------------------------------

function PathCourseRow({ course, index, pathId }: { course: any; index: number; pathId: string }) {
  const { t } = useTranslation();
  const removeMut = useRemoveCourseFromPath(pathId);
  const courseId = course.id || course.course_id;

  return (
    <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg p-3 group">
      <GripVertical className="h-4 w-4 text-gray-300 shrink-0" />
      <div className="flex items-center justify-center h-7 w-7 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold shrink-0">
        {index + 1}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{course.title}</p>
        <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
          {course.duration_minutes != null && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {course.duration_minutes >= 60 ? `${Math.round(course.duration_minutes / 60)}h` : `${course.duration_minutes}m`}
            </span>
          )}
          {course.difficulty && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${difficultyColor[course.difficulty?.toLowerCase()] || ""}`}>
              {t(`learningPaths.difficulty.${course.difficulty?.toLowerCase()}`, { defaultValue: course.difficulty })}
            </span>
          )}
        </div>
      </div>
      <button
        onClick={() => removeMut.mutate(courseId)}
        disabled={removeMut.isPending}
        className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Course Picker
// ---------------------------------------------------------------------------

function CoursePicker({
  pathId,
  existingCourseIds,
  onClose,
}: {
  pathId: string;
  existingCourseIds: string[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const { data } = useCourses({ status: "published" });
  const addMut = useAddCourseToPath(pathId);

  const allCourses: any[] = data?.data ?? [];
  const available = allCourses.filter(
    (c) => !existingCourseIds.includes(c.id) && (!q || c.title?.toLowerCase().includes(q.toLowerCase())),
  );

  const handleAdd = async (courseId: string) => {
    try {
      await addMut.mutateAsync({ course_id: courseId });
      toast.success(t("learningPaths.courseAdded"));
    } catch {
      toast.error(t("learningPaths.addCourseFailed"));
    }
  };

  return (
    <div className="mt-4 border border-blue-200 rounded-xl bg-blue-50/30 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-gray-900">{t("learningPaths.addCourse")}</h4>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("learningPaths.searchCourses")}
          autoFocus
          className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
        />
      </div>
      <div className="max-h-48 overflow-y-auto space-y-1">
        {available.length === 0 ? (
          <p className="text-sm text-gray-400 py-4 text-center">
            {q ? t("learningPaths.noCoursesMatch") : t("learningPaths.allCoursesAdded")}
          </p>
        ) : (
          available.slice(0, 10).map((course) => (
            <button
              key={course.id}
              onClick={() => handleAdd(course.id)}
              disabled={addMut.isPending}
              className="w-full flex items-center gap-3 px-3 py-2 text-left rounded-lg hover:bg-white transition"
            >
              <BookOpen className="h-4 w-4 text-gray-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{course.title}</p>
                <p className="text-xs text-gray-500">
                  {course.duration_minutes != null && `${course.duration_minutes}m`}
                  {course.difficulty && ` · ${course.difficulty}`}
                </p>
              </div>
              <Plus className="h-4 w-4 text-blue-600 shrink-0" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
