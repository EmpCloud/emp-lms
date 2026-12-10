import { localizedError } from "@/lib/localized-error";
import { useState, useMemo, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import {
  Search,
  Filter,
  Plus,
  Clock,
  Users,
  Star,
  BookOpen,
  FolderOpen,
  Pencil,
  Trash2,
  Loader2,
  ArrowUpRight,
} from "lucide-react";
import { useCourses, useCategories, useDeleteCourse } from "@/api/hooks";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import { formatDuration, formatNumber, cn } from "@/lib/utils";
import Pagination from "@/components/Pagination";

const DIFFICULTIES = [
  "All",
  "Beginner",
  "Intermediate",
  "Advanced",
  "Expert",
] as const;
const TABS = ["All", "Published", "Draft"] as const;

/* ── Difficulty Badge ────────────────────────────────────────────────────── */
function DifficultyBadge({ level }: { level: string }) {
  const { t } = useTranslation();
  const color =
    level.toLowerCase() === "advanced" || level.toLowerCase() === "expert"
      ? "bg-violet-100 text-violet-800 ring-violet-200"
      : level.toLowerCase() === "intermediate"
        ? "bg-amber-50 text-amber-800 ring-amber-200"
        : "bg-emerald-50 text-emerald-800 ring-emerald-200";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${color}`}
    >
      {t(`courseList.difficulty.${level.toLowerCase()}`, {
        defaultValue: level,
      })}
    </span>
  );
}

/* ── Star Rating ─────────────────────────────────────────────────────────── */
function StarRating({ rating }: { rating: number }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1 text-sm text-gray-600">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      {rating == null ? t("courseList.na") : formatNumber(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
    </span>
  );
}

/* ── Course Card Skeleton ────────────────────────────────────────────────── */
function CardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="h-40 bg-gray-200" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-3/4 rounded bg-gray-200" />
        <div className="h-3 w-1/2 rounded bg-gray-100" />
        <div className="flex gap-3">
          <div className="h-3 w-16 rounded bg-gray-100" />
          <div className="h-3 w-16 rounded bg-gray-100" />
        </div>
      </div>
    </div>
  );
}

/* ── Main Page ───────────────────────────────────────────────────────────── */
export default function CourseListPage() {
  const [failedThumbnails, setFailedThumbnails] = useState<Set<string>>(
    () => new Set(),
  );
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminRole(user?.role);

  /* Filters from URL */
  const search = searchParams.get("search") ?? "";
  const category = searchParams.get("category") ?? "";
  const difficulty = searchParams.get("difficulty") ?? "All";
  const tab = (isAdmin ? searchParams.get("tab") ?? "All" : "Published") as (typeof TABS)[number];
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("pageSize")) || 10),
  );

  /* Local search state (debounce-friendly) */
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  /* Build query params */
  const queryParams = useMemo(() => {
    const p: Record<string, any> = { page, perPage: limit };
    for (const key of ["skill", "role", "language", "max_duration"]) {
      const value = searchParams.get(key);
      if (value) p[key] = value;
    }
    if (search) p.search = search;
    // BUG-06: the server filter (courseFilterSchema / course.service) reads
    // `category_id`, not `category` — sending the wrong key silently did nothing.
    if (category) p.category_id = category;
    if (difficulty !== "All") p.difficulty = difficulty.toLowerCase();
    if (tab === "Published") p.status = "published";
    else if (tab === "Draft") p.status = "draft";
    if (!isAdmin) p.status = "published";
    return p;
  }, [search, category, difficulty, tab, page, limit, searchParams, isAdmin]);

  const {
    data: coursesRes,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useCourses(queryParams);
  const { data: categoriesRes } = useCategories();
  const deleteCourse = useDeleteCourse();
  const navigate = useNavigate();
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const courses = coursesRes?.data ?? [];
  const meta = coursesRes?.meta;
  const total = meta?.total ?? courses.length;
  const categories: any[] = categoriesRes?.data ?? [];

  /* ── helpers ───────────────────────────────────────────────────────── */
  function setParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value && value !== "All") next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page"); // reset page on filter change
    setSearchParams(next);
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setParam("search", searchInput);
  }

  // Keep the input aligned with browser back/forward navigation.
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Use the latest URL when the timer fires so a concurrent filter change
  // is retained. Replace history while typing; Enter still submits directly.
  useEffect(() => {
    if (searchInput === search) return;
    const timer = setTimeout(() => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (searchInput.trim()) next.set("search", searchInput.trim());
        else next.delete("search");
        next.delete("page");
        return next;
      }, { replace: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, search, setSearchParams]);

  /* ── render ────────────────────────────────────────────────────────── */
  return (
    <div className="learner-experience space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t("courseList.title")}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t("courseList.subtitle")}
          </p>
        </div>
        {isAdmin && (
          <Link
            to="/courses/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t("courseList.createCourse")}
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm md:flex-row md:items-center">
        {/* Search */}
        <form onSubmit={handleSearch} className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            aria-label={t("courseList.searchPlaceholder")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("courseList.searchPlaceholder")}
            className="w-full rounded-lg border border-gray-200 py-2 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
        </form>

        {/* Category */}
        <div className="relative">
          <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <select
            aria-label={t("courseForm.category")}
            value={category}
            onChange={(e) => setParam("category", e.target.value)}
            className="appearance-none rounded-lg border border-gray-200 bg-white py-2 pl-10 pr-8 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">{t("courseList.allCategories")}</option>
            {categories
              .filter((c: any) => c && typeof c === "object" && c.id)
              .map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>

        {/* Difficulty */}
        <select
          aria-label={t("courseList.allLevels")}
          value={difficulty}
          onChange={(e) => setParam("difficulty", e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
        >
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {d === "All"
                ? t("courseList.allLevels")
                : t(`courseList.difficulty.${d.toLowerCase()}`, {
                    defaultValue: d,
                  })}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        {["skill", "role", "language"].map((key) => (
          <label key={key} className="text-sm font-medium text-slate-700">
            {t(`learnerExperience.${key}`)}
            <input
              name={key}
              value={searchParams.get(key) || ""}
              onChange={(e) => setParam(key, e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal"
            />
          </label>
        ))}
        <label className="text-sm font-medium text-slate-700">
          {t("learnerExperience.duration")}
          <select
            value={searchParams.get("max_duration") || ""}
            onChange={(e) => setParam("max_duration", e.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal"
          >
            <option value="">{t("common.all")}</option>
            {[15, 30, 60, 120].map((n) => (
              <option key={n} value={n}>
                {t("learnerExperience.withinMinutes", { count: n })}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={() => {
            setSearchInput("");
            setSearchParams({});
          }}
          className="min-h-11 self-end rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium"
        >
          {t("learnerExperience.clearFilters")}
        </button>
      </div>
      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <p>{t("learnerExperience.discoveryError")}</p>
          <button
            disabled={isFetching}
            onClick={() => {
              void refetch();
            }}
            className="mt-2 min-h-11 font-medium underline"
          >
            {t("common.retry")}
          </button>
        </div>
      )}
      <p role="status" className="text-sm text-slate-600">
        {t("learnerExperience.resultCount", { count: total })}
      </p>
      {/* Status Tabs */}
      <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
        {(isAdmin ? TABS : (["Published"] as const)).map((tabName) => (
          <button
            key={tabName}
            aria-pressed={tab === tabName}
            onClick={() => setParam("tab", tabName)}
            className={cn(
              "flex-1 rounded-md px-4 py-2 text-sm font-medium transition",
              tab === tabName
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700",
            )}
          >
            {tabName === "All"
              ? t("common.all")
              : tabName === "Published"
                ? t("courseList.tabPublished")
                : t("courseList.tabDraft")}
          </button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? null : Array.isArray(courses) && courses.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {courses
            .filter(
              (course: any) =>
                course && typeof course === "object" && course.id,
            )
            .map((course: any) => (
              <div
                key={course.id}
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:border-indigo-300 hover:shadow-lg focus-within:ring-2 focus-within:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
              >
                <Link to={`/courses/${course.id}`} className="block">
                  {/* Thumbnail */}
                  <div className="relative h-32 overflow-hidden bg-slate-100">
                    {/* /courses list endpoint (db.raw) returns snake_case */}
                    {(course.thumbnail_url ?? course.thumbnailUrl) &&
                    !failedThumbnails.has(
                      course.thumbnail_url ?? course.thumbnailUrl,
                    ) ? (
                      <img
                        loading="lazy"
                        decoding="async"
                        src={course.thumbnail_url ?? course.thumbnailUrl}
                        alt={course.title}
                        onError={() =>
                          setFailedThumbnails((failed) =>
                            new Set(failed).add(
                              course.thumbnail_url ?? course.thumbnailUrl,
                            ),
                          )
                        }
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className={cn(
                          "flex h-full w-full items-center justify-center bg-gradient-to-br",
                          {
                            "from-violet-50 via-indigo-50 to-purple-100 dark:from-violet-950 dark:via-slate-900 dark:to-indigo-950":
                              ["advanced", "expert"].includes(
                                course.difficulty?.toLowerCase(),
                              ),
                            "from-amber-50 via-orange-50 to-rose-100 dark:from-amber-950 dark:via-slate-900 dark:to-orange-950":
                              course.difficulty?.toLowerCase() ===
                              "intermediate",
                            "from-sky-50 via-blue-50 to-indigo-100 dark:from-sky-950 dark:via-slate-900 dark:to-indigo-950":
                              !["advanced", "expert", "intermediate"].includes(
                                course.difficulty?.toLowerCase(),
                              ),
                          },
                        )}
                      >
                        <div className="rounded-2xl border border-white/80 bg-white/70 p-3 shadow-sm dark:border-white/10 dark:bg-white/5">
                          <BookOpen
                            aria-hidden="true"
                            className="h-8 w-8 text-indigo-500 dark:text-indigo-300"
                          />
                        </div>
                      </div>
                    )}
                    {course.difficulty && (
                      <div className="absolute left-3 top-3">
                        <DifficultyBadge level={course.difficulty} />
                      </div>
                    )}
                  </div>
                </Link>

                {/* Admin actions overlay */}
                {isAdmin && (
                  <div className="absolute right-3 top-3 flex gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        navigate(`/courses/${course.id}/edit`);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 text-gray-700 shadow-sm hover:bg-indigo-50 hover:text-indigo-600"
                      title={t("courseList.editCourse")}
                      aria-label={`${t("courseList.editCourse")} ${course.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDeleteTarget({ id: course.id, title: course.title });
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 text-gray-700 shadow-sm hover:bg-red-50 hover:text-red-600"
                      title={t("courseList.deleteCourse")}
                      aria-label={`${t("courseList.deleteCourse")} ${course.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <Link
                  to={`/courses/${course.id}`}
                  className="flex flex-1 flex-col"
                >
                  {/* Body */}
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="min-h-12 line-clamp-2 text-base font-semibold leading-6 text-slate-900 group-hover:text-indigo-600 dark:text-slate-100">
                      {course.title}
                    </h3>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {course.instructor ??
                        course.instructorName ??
                        course.instructor_name ??
                        t("courseList.notAssigned")}
                    </p>

                    {/* Meta row */}
                    {/* /courses list endpoint (db.raw) returns snake_case */}
                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      {(course.duration_minutes ?? course.duration) != null && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDuration(
                            course.duration_minutes ?? course.duration,
                          )}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {course.enrollment_count ?? course.enrollmentCount ?? 0}
                      </span>
                      {Number(course.avg_rating ?? course.avgRating ?? 0) >
                        0 && (
                        <StarRating
                          rating={Number(
                            course.avg_rating ?? course.avgRating ?? 0,
                          )}
                        />
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between text-sm font-medium text-indigo-600 dark:text-indigo-300">
                      <span>
                        {t("courseList.viewCourse", {
                          defaultValue: "View course",
                        })}
                      </span>
                      <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                    </div>
                  </div>
                </Link>
              </div>
            ))}
        </div>
      ) : (
        /* Empty state */
        <div className="flex flex-col items-center justify-center rounded-2xl bg-white py-20 shadow-sm">
          <FolderOpen className="h-12 w-12 text-gray-300" />
          <h3 className="mt-4 text-lg font-semibold text-gray-700">
            {t("courseList.noCoursesFound")}
          </h3>
          <p className="mt-1 text-sm text-gray-400">
            {t("courseList.adjustFilters")}
          </p>
        </div>
      )}

      <Pagination
        page={page}
        pageSize={limit}
        total={total}
        onPageChange={(nextPage) => setParam("page", String(nextPage))}
        onPageSizeChange={(size) => setParam("pageSize", String(size))}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => !deleteCourse.isPending && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-50">
                  <Trash2 className="h-5 w-5 text-red-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {t("courseList.deleteCourse")}
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {t("courseList.deleteBody", { title: deleteTarget.title })}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 rounded-b-xl border-t border-gray-100 bg-gray-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteCourse.isPending}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={() =>
                  deleteCourse.mutate(deleteTarget.id, {
                    onSuccess: () => {
                      toast.success(t("courseList.courseDeleted"));
                      setDeleteTarget(null);
                    },
                    onError: (err: any) => {
                      toast.error(
                        localizedError(err, t("courseList.deleteFailed")),
                      );
                    },
                  })
                }
                disabled={deleteCourse.isPending}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteCourse.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />{" "}
                    {t("courseList.deleting")}
                  </>
                ) : (
                  t("common.delete")
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
