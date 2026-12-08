import LearnerActions from "@/components/LearnerActions";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  Clock,
  Calendar,
  Play,
  CheckCircle,
  Library,
  RefreshCw,
  Search,
} from "lucide-react";
import { useMyEnrollments, useMyLearningSummary } from "@/api/hooks";
import { formatDate, formatNumber, formatPercent } from "@/lib/utils";
import Pagination from "@/components/Pagination";

type Tab = "in-progress" | "completed" | "all";

// The server returns enrollments with snake_case columns (progress_percentage,
// time_spent_minutes, last_accessed_at, course_id, course_title). Normalize to
// a single shape so the render code below doesn't have to juggle field names.
function getProgress(e: any): number {
  return Number(e.progress_percentage ?? e.progress ?? 0);
}

export default function MyLearningPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") || "in-progress") as Tab;
  const setTab = (value: Tab) =>
    setParams((p) => {
      p.set("tab", value);
      p.delete("page");
      return p;
    });
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(params.get("pageSize")) || 10),
  );
  const setPage = (value: number) =>
    setParams((p) => {
      p.set("page", String(value));
      return p;
    });
  const setPageSize = (value: number) =>
    setParams((p) => {
      p.set("pageSize", String(value));
      p.delete("page");
      return p;
    });
  const search = params.get("search") || "";
  const setSearch = (value: string) =>
    setParams(
      (p) => {
        if (value) p.set("search", value);
        else p.delete("search");
        p.delete("page");
        return p;
      },
      { replace: true },
    );
  const { data, isLoading, isError, isFetching, refetch } = useMyEnrollments({
    page,
    perPage: pageSize,
    search,
    ...(tab === "in-progress"
      ? { status: "active" }
      : tab === "completed"
        ? { status: "completed" }
        : {}),
  });
  const summary = useMyLearningSummary();

  const enrollments: any[] = data?.data ?? [];

  const filtered = enrollments;

  const tabs: { key: Tab; label: string }[] = [
    { key: "in-progress", label: t("myLearning.tabInProgress") },
    { key: "completed", label: t("myLearning.tabCompleted") },
    { key: "all", label: t("common.all") },
  ];
  const visibleEnrollments = filtered;
  const total = data?.meta?.total ?? filtered.length;
  const completedCount = summary.data?.data?.completed ?? 0;
  const inProgressCount = summary.data?.data?.in_progress ?? 0;
  const averageProgress = summary.data?.data?.average_progress ?? 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="flex flex-col items-center py-20 text-center text-red-600"
        role="alert"
      >
        <p>{t("myLearning.loadError")}</p>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
          {t("common.retry", { defaultValue: "Try again" })}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {t("myLearning.title")}
      </h1>

      <div className="mb-7">
        <LearnerActions />
      </div>

      {summary.isError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-amber-200 p-4"
        >
          <p>{t("myLearning.loadError")}</p>
          <button
            className="min-h-11 underline"
            onClick={() => {
              void summary.refetch();
            }}
          >
            {t("common.retry")}
          </button>
        </div>
      )}
      <div className="mb-7 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/50">
          <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-300" />
          <p className="mt-3 text-2xl font-bold text-gray-900">
            {summary.isError ? "\u2014" : formatNumber(inProgressCount)}
          </p>
          <p className="text-sm text-gray-500">
            {t("myLearning.tabInProgress")}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
          <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
          <p className="mt-3 text-2xl font-bold text-gray-900">
            {summary.isError ? "\u2014" : formatNumber(completedCount)}
          </p>
          <p className="text-sm text-gray-500">
            {t("myLearning.tabCompleted")}
          </p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/50">
          <Library className="h-5 w-5 text-indigo-600 dark:text-indigo-300" />
          <p className="mt-3 text-2xl font-bold text-gray-900">
            {summary.isError ? "\u2014" : formatPercent(averageProgress)}
          </p>
          <p className="text-sm text-gray-500">
            {t("myLearning.averageProgress")}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-6 -mb-px">
          {tabs.map((tabItem) => (
            <button
              key={tabItem.key}
              aria-pressed={tab === tabItem.key}
              onClick={() => setTab(tabItem.key)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                tab === tabItem.key
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </nav>
      </div>
      <label className="relative mb-6 block max-w-md">
        <span className="sr-only">{t("myLearning.searchLabel")}</span>
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("myLearning.searchPlaceholder")}
          className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm"
        />
      </label>

      {/* Empty state — copy depends on which tab is active and whether the
          user has any enrollments at all. */}
      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-gradient-to-br from-gray-50 to-indigo-50/60 py-16 text-center dark:from-slate-900 dark:to-indigo-950/30">
          <Library className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-gray-600 mb-4">
            {search
              ? t("learnerExperience.noMatches")
              : enrollments.length === 0
                ? t("myLearning.emptyNone")
                : tab === "in-progress"
                  ? t("myLearning.emptyInProgress")
                  : tab === "completed"
                    ? t("myLearning.emptyCompleted")
                    : t("myLearning.emptyAll")}
          </p>
          {search && (
            <button
              className="mr-3 min-h-11 rounded-lg border px-4"
              onClick={() => setSearch("")}
            >
              {t("learnerExperience.clearFilters")}
            </button>
          )}
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            {t("myLearning.browseCatalog")}
          </Link>
        </div>
      )}

      {/* Cards grid */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleEnrollments.map((enrollment: any) => {
            const progress = getProgress(enrollment);
            const timeSpent =
              enrollment.time_spent_minutes ?? enrollment.time_spent;
            const lastAccessed =
              enrollment.last_accessed_at ?? enrollment.last_accessed;
            const courseId =
              enrollment.course_id ??
              enrollment.courseId ??
              enrollment.course?.id;
            return (
              <div
                key={enrollment.id}
                className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col"
              >
                <h3 className="text-lg font-semibold text-gray-900 mb-3 line-clamp-2">
                  {enrollment.course_title ??
                    enrollment.course?.title ??
                    t("myLearning.untitledCourse")}
                </h3>

                {/* Progress bar */}
                <div className="mb-3">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-500">
                      {t("myLearning.progress")}
                    </span>
                    <span className="font-medium text-gray-900">
                      {formatPercent(progress)}
                    </span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        progress >= 100 ? "bg-green-500" : "bg-blue-600"
                      }`}
                      style={{ width: `${Math.min(progress, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Meta */}
                <div className="flex flex-col gap-1.5 text-sm text-gray-500 mb-4">
                  {timeSpent != null && Number(timeSpent) > 0 && (
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4" />
                      {t("myLearning.minSpent", { count: Number(timeSpent) })}
                    </span>
                  )}
                  {lastAccessed && (
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" />
                      {t("myLearning.lastAccessed", {
                        date: formatDate(lastAccessed),
                      })}
                    </span>
                  )}
                </div>

                <div className="mt-auto">
                  {progress >= 100 ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-green-600">
                      <CheckCircle className="h-4 w-4" />
                      {t("myLearning.completed")}
                    </span>
                  ) : (
                    <Link
                      to={`/courses/${courseId}/learn`}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <Play className="h-4 w-4" />
                      {t("myLearning.continue")}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
