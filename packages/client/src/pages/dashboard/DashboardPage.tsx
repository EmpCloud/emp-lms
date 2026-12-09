import LearnerActions from "@/components/LearnerActions";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Clock,
  Users,
  Award,
  Play,
  Flame,
  ArrowRight,
  CalendarDays,
  LayoutGrid,
  AlertTriangle,
  RefreshCw,
  SlidersHorizontal,
  Info,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useTranslation } from "react-i18next";
import { chartTooltipProps } from "@/lib/chart-theme";
import { useOverviewAnalytics, useMyEnrollments, useMyCertificates, useMyPoints } from "@/api/hooks";
import { formatDate, formatTime, formatNumber, formatPercent } from "@/lib/utils";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";

/* ── Skeleton ────────────────────────────────────────────────────────────── */
function StatSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 h-10 w-10 rounded-lg bg-gray-200" />
      <div className="mb-2 h-4 w-20 rounded bg-gray-200" />
      <div className="h-7 w-14 rounded bg-gray-200" />
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl bg-white p-6 shadow-sm">
      <div className="mb-4 h-5 w-40 rounded bg-gray-200" />
      <div className="h-64 w-full rounded bg-gray-100" />
    </div>
  );
}

function ActivitySkeleton() {
  return (
    <div className="animate-pulse space-y-3 rounded-2xl bg-white p-6 shadow-sm">
      <div className="mb-4 h-5 w-36 rounded bg-gray-200" />
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-gray-200" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-3/4 rounded bg-gray-200" />
            <div className="h-3 w-1/2 rounded bg-gray-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Stat Card ───────────────────────────────────────────────────────────── */
interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  description?: string;
  /** When set, the card becomes a clickable link to this route. */
  to?: string;
}

function StatCard({ label, value, icon, color, description, to }: StatCardProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">{label}</p>
        <div className={`inline-flex shrink-0 rounded-xl p-2.5 ${color}`}>{icon}</div>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">{value}</p>
      {description && <div className="mt-4 hidden items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 sm:flex dark:border-slate-800 dark:text-slate-400"><span>{description}</span>{to && <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-indigo-500" />}</div>}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="block h-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:p-5 dark:border-slate-700 dark:bg-slate-900"
      >
        {body}
      </Link>
    );
  }

  return (
    <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900">
      {body}
    </div>
  );
}

/* ── Quick Link ──────────────────────────────────────────────────────────── */
function QuickLink({
  to,
  icon,
  label,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
    >
      {icon}
      <span className="flex-1">{label}</span>
      <ArrowRight className="h-4 w-4 text-gray-400" />
    </Link>
  );
}

/* ── Main Page ───────────────────────────────────────────────────────────── */
export default function DashboardPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminRole(user?.role);
  const [periodDays, setPeriodDays] = useState("90");
  const [dashboardScope, setDashboardScope] = useState<"organization" | "personal">(
    isAdmin ? "organization" : "personal",
  );
  const [activityStatus, setActivityStatus] = useState("all");
  const [activityPage, setActivityPage] = useState(1);
  const cardIds = ["courses", "enrollments", "completed", "certificates", "streak"];
  const [hiddenCards, setHiddenCards] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lms-dashboard-hidden-cards") ?? "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [cardOrder, setCardOrder] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lms-dashboard-card-order") ?? "null");
      return Array.isArray(saved) && saved.length === cardIds.length ? saved : cardIds;
    } catch {
      return cardIds;
    }
  });
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    localStorage.setItem("lms-dashboard-hidden-cards", JSON.stringify(hiddenCards));
    localStorage.setItem("lms-dashboard-card-order", JSON.stringify(cardOrder));
  }, [hiddenCards, cardOrder]);
  const moveCard = (id: string, direction: -1 | 1) => {
    setCardOrder((current) => {
      const index = current.indexOf(id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  // Admin gets the full analytics endpoint; employees compute from their
  // own enrollments (the analytics route is admin-only and 403s otherwise).
  const {
    data: analytics,
    isLoading: analyticsLoading,
    isError: analyticsError,
    refetch: refetchAnalytics,
    dataUpdatedAt: analyticsUpdatedAt,
    isFetching: analyticsFetching,
  } = useOverviewAnalytics(isAdmin);
  const {
    data: allEnrollments,
    isLoading: enrollmentsLoading,
    isError: enrollmentsError,
    refetch: refetchEnrollments,
    dataUpdatedAt: enrollmentsUpdatedAt,
    isFetching: enrollmentsFetching,
  } =
    useMyEnrollments({ perPage: 100 });
  const { data: certs, refetch: refetchCerts } = useMyCertificates();
  // Streak is always a personal metric (the logged-in user's own streak),
  // regardless of admin vs employee.
  const { data: myPoints, refetch: refetchPoints } = useMyPoints();
  const myStreak = (myPoints?.data as any)?.streak ?? 0;

  const isLoading = (isAdmin ? analyticsLoading : false) || enrollmentsLoading;
  const hasDataError = enrollmentsError || (isAdmin && analyticsError);
  const isRefreshing = enrollmentsFetching || (isAdmin && analyticsFetching);
  const lastUpdatedAt = Math.max(
    enrollmentsUpdatedAt,
    isAdmin ? analyticsUpdatedAt : 0,
  );
  const refreshDashboard = () => {
    void refetchEnrollments();
    void refetchCerts();
    void refetchPoints();
    if (isAdmin) void refetchAnalytics();
  };

  const myEnrollmentList: any[] = allEnrollments?.data ?? [];
  const myCertsList: any[] = certs?.data ?? [];

  // Recent enrollments — sorted by most recent activity
  const periodStart = periodDays === "all"
    ? null
    : Date.now() - Number(periodDays) * 24 * 60 * 60 * 1000;
  const periodEnrollments = myEnrollmentList.filter((enrollment: any) => {
    if (!periodStart) return true;
    const value = enrollment.updatedAt || enrollment.updated_at || enrollment.enrolledAt || enrollment.enrolled_at;
    const timestamp = value ? new Date(value).getTime() : 0;
    return timestamp >= periodStart;
  });
  const recentEnrollments: any[] = [...periodEnrollments]
    .sort((a: any, b: any) => {
      const da = a.updatedAt || a.updated_at || a.enrolledAt || a.enrolled_at || "";
      const db2 = b.updatedAt || b.updated_at || b.enrolledAt || b.enrolled_at || "";
      return db2 > da ? 1 : -1;
    });
  const nextEnrollment = recentEnrollments.find((enrollment: any) => {
    const progress = Number(
      enrollment.progressPercentage ?? enrollment.progress_percentage ?? enrollment.progress ?? 0,
    );
    return enrollment.status !== "completed" && progress < 100;
  });
  const nextCourseId =
    nextEnrollment?.course_id ?? nextEnrollment?.courseId ?? nextEnrollment?.course?.id;
  const continueLearningTo = nextCourseId
    ? `/courses/${nextCourseId}/learn`
    : "/my-learning";
  const filteredActivity = recentEnrollments.filter((enrollment: any) => {
    if (activityStatus === "all") return true;
    const progress = Number(
      enrollment.progressPercentage ?? enrollment.progress_percentage ?? enrollment.progress ?? 0,
    );
    return activityStatus === "completed"
      ? enrollment.status === "completed" || progress >= 100
      : enrollment.status !== "completed" && progress < 100;
  });
  const activityPageSize = 5;
  const activityPageCount = Math.max(1, Math.ceil(filteredActivity.length / activityPageSize));
  const visibleActivity = filteredActivity.slice(
    (activityPage - 1) * activityPageSize,
    activityPage * activityPageSize,
  );

  // For employees: derive stats from their own enrollments + certs.
  const raw = analytics?.data ?? {};
  const completedEnrollments = periodEnrollments.filter(
    (e: any) => e.status === "completed",
  );
  const showOrganizationMetrics = isAdmin && dashboardScope === "organization";
  const stats = showOrganizationMetrics
    ? {
        totalCourses: raw.total_courses ?? raw.totalCourses ?? 0,
        myEnrollments: raw.total_enrollments ?? raw.myEnrollments ?? 0,
        completed: raw.completed_enrollments ?? raw.completed ?? 0,
        certificatesEarned:
          raw.total_certificates_issued ?? raw.certificatesEarned ?? 0,
        currentStreak: myStreak,
        completionByMonth: raw.completion_by_month ?? raw.completionByMonth ?? [],
      }
    : {
        totalCourses: periodEnrollments.length,
        myEnrollments: periodEnrollments.length,
        completed: completedEnrollments.length,
        certificatesEarned: myCertsList.length,
        currentStreak: myStreak,
        completionByMonth: [] as any[],
      };

  // Build chart data — for employees, show per-course progress as a bar chart
  // since we don't have monthly aggregation without the analytics endpoint.
  const chartData: { name: string; completion: number }[] =
    stats.completionByMonth.length > 0
      ? // BUG-05: the admin /analytics/overview payload uses { month, completions },
        // but the chart reads dataKey="name"/"completion" — passing it through
        // verbatim rendered empty axes. Map it to the chart's expected shape.
        stats.completionByMonth.map((r: any) => ({
          name: r.name ?? r.month ?? "",
          completion: Number(r.completion ?? r.completions ?? 0),
        }))
      : periodEnrollments.slice(0, 8).map((e: any) => ({
          // Keep the full title in the data — the X axis truncates via
          // tickFormatter and the tooltip shows the complete name.
          name: e.course_title ?? e.courseTitle ?? e.course?.title ?? "Course",
          completion: Number(e.progress_percentage ?? e.progressPercentage ?? e.progress ?? 0),
        }));

  /* ── Loading state ─────────────────────────────────────────────────── */
  const cardLabels: Record<string, string> = {
    courses: t("dashboard.totalCourses"),
    enrollments: showOrganizationMetrics ? t("dashboard.enrollments") : t("dashboard.myEnrollments"),
    completed: t("dashboard.completed"),
    certificates: showOrganizationMetrics ? t("dashboard.certificatesIssued") : t("dashboard.certificatesEarned"),
    streak: t("dashboard.currentStreak"),
  };
  const midpoint = Math.max(1, Math.floor(chartData.length / 2));
  const previousCompletion = chartData.length > 1
    ? Math.round(chartData.slice(0, midpoint).reduce((sum, item) => sum + item.completion, 0) / midpoint)
    : 0;
  const currentRows = chartData.slice(midpoint);
  const currentCompletion = currentRows.length
    ? Math.round(currentRows.reduce((sum, item) => sum + item.completion, 0) / currentRows.length)
    : (chartData[0]?.completion ?? 0);
  const completionChange = currentCompletion - previousCompletion;
  const completionIsCount = showOrganizationMetrics;
  const completionUnit = completionIsCount ? t("dashboard.completions") : "%";
  const completionDefinition = completionIsCount
    ? t("dashboard.monthlyCompletionDescription")
    : t("dashboard.courseProgressDescription");

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <StatSkeleton key={i} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ChartSkeleton />
          </div>
          <ActivitySkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-6 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white to-indigo-50/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:border-slate-700 dark:from-slate-900 dark:to-slate-800">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">{t("dashboard.workspace", { defaultValue: "Learning workspace" })}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">{t("dashboard.title")}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {t("dashboard.welcome")}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3" aria-label={t("dashboard.filtersAria")}>
          <label className="text-xs font-medium text-gray-600">
            {t("dashboard.period")}
            <select
              value={periodDays}
              onChange={(event) => setPeriodDays(event.target.value)}
              className="mt-1 block rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800"
            >
              <option value="30">{t("dashboard.last30Days")}</option>
              <option value="90">{t("dashboard.last90Days")}</option>
              <option value="365">{t("dashboard.last12Months")}</option>
              <option value="all">{t("dashboard.allTime")}</option>
            </select>
          </label>
          {isAdmin && (
            <label className="text-xs font-medium text-gray-600">
              {t("dashboard.scope")}
              <select
                value={dashboardScope}
                onChange={(event) => setDashboardScope(event.target.value as "organization" | "personal")}
                className="mt-1 block rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800"
              >
                <option value="organization">{t("dashboard.organization")}</option>
                <option value="personal">{t("dashboard.myLearningScope")}</option>
              </select>
            </label>
          )}
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              onClick={refreshDashboard}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              {t("dashboard.refresh")}
            </button>
            <span className="text-[11px] text-gray-500">
              {lastUpdatedAt
                ? t("dashboard.updatedAt", { time: formatTime(new Date(lastUpdatedAt)) })
                : t("dashboard.notUpdatedYet")}
            </span>
          </div>
        </div>
      </div>

      {hasDataError && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-semibold text-amber-900">{t("application.dashboardDataCouldNotBeLoaded")}</p>
              <p className="mt-0.5 text-sm text-amber-800">
                {t("application.someValuesAreUnavailableCheckTheBackendConnectionAndTryAgain")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={refreshDashboard}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("application.retry")}</button>
        </div>
      )}

      {!hasDataError && Number(stats.totalCourses) === 0 && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
          <h2 className="text-base font-semibold text-indigo-950">
            {isAdmin ? t("application.setUpYourLearningWorkspace") : t("application.startYourFirstCourse")}
          </h2>
          <p className="mt-1 text-sm text-indigo-800">
            {isAdmin
              ? t("application.createACourseAndInviteLearnersToBeginTrackingActivityHere")
              : t("application.browseTheCatalogAndEnrollToSeeProgressAndRecommendations")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={isAdmin ? "/courses/new" : "/courses"} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              {isAdmin ? t("application.createYourFirstCourse") : t("application.browseCourses")}
            </Link>
            {isAdmin && (
              <Link to="/users" className="rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100">
                {t("application.inviteLearners")}</Link>
            )}
          </div>
        </div>
      )}

      {/* ── Stats Grid ──────────────────────────────────────────────────── */}
      <LearnerActions />

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-700">{t("dashboard.overviewCards")}</h2>
        <button type="button" onClick={() => setCustomizing((value) => !value)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50">
          <SlidersHorizontal className="h-4 w-4" /> {t("dashboard.customize")}
        </button>
      </div>
      {customizing && (
        <ul className="grid gap-2 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t("dashboard.customizeCardsAria")}>
          {cardOrder.map((id, index) => (
            <li key={id} className="flex items-center gap-2 rounded-lg border border-gray-100 px-3 py-2">
              <input id={`dashboard-card-${id}`} type="checkbox" checked={!hiddenCards.includes(id)} onChange={() => setHiddenCards((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])} />
              <label htmlFor={`dashboard-card-${id}`} className="flex-1 text-sm text-gray-700">{cardLabels[id]}</label>
              <button type="button" aria-label={t("dashboard.moveCardUp", { title: cardLabels[id] })} disabled={index === 0} onClick={() => moveCard(id, -1)} className="rounded px-1.5 py-1 text-xs hover:bg-gray-100 disabled:opacity-30">↑</button>
              <button type="button" aria-label={t("dashboard.moveCardDown", { title: cardLabels[id] })} disabled={index === cardOrder.length - 1} onClick={() => moveCard(id, 1)} className="rounded px-1.5 py-1 text-xs hover:bg-gray-100 disabled:opacity-30">↓</button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
        {!hiddenCards.includes("courses") && <div style={{ order: cardOrder.indexOf("courses") }}><StatCard
          label={t("dashboard.totalCourses")}
          value={hasDataError ? "—" : (stats?.totalCourses ?? 0)}
          icon={<BookOpen className="h-5 w-5 text-indigo-600" />}
          color="bg-indigo-50"
          description={t("dashboard.openCourseCatalog")}
          to="/courses"
        /></div>}
        {!hiddenCards.includes("enrollments") && <div style={{ order: cardOrder.indexOf("enrollments") }}><StatCard
          label={showOrganizationMetrics ? t("dashboard.enrollments") : t("dashboard.myEnrollments")}
          value={hasDataError ? "—" : (stats?.myEnrollments ?? 0)}
          icon={<Users className="h-5 w-5 text-sky-600" />}
          color="bg-sky-50"
          description={showOrganizationMetrics ? t("dashboard.viewEnrollmentAnalytics") : t("dashboard.viewYourLearning")}
          to={showOrganizationMetrics ? "/analytics" : "/my-learning"}
        /></div>}
        {!hiddenCards.includes("completed") && <div style={{ order: cardOrder.indexOf("completed") }}><StatCard
          label={t("dashboard.completed")}
          value={hasDataError ? "—" : (stats?.completed ?? 0)}
          icon={<Award className="h-5 w-5 text-emerald-600" />}
          color="bg-emerald-50"
          description={t("dashboard.reviewCompletedLearning")}
          to={showOrganizationMetrics ? "/analytics" : "/my-learning"}
        /></div>}
        {!hiddenCards.includes("certificates") && <div style={{ order: cardOrder.indexOf("certificates") }}><StatCard
          label={showOrganizationMetrics ? t("dashboard.certificatesIssued") : t("dashboard.certificatesEarned")}
          value={hasDataError ? "—" : (stats?.certificatesEarned ?? 0)}
          icon={<Award className="h-5 w-5 text-amber-600" />}
          color="bg-amber-50"
          description={t("dashboard.openCertificates")}
          to={showOrganizationMetrics ? "/certifications" : "/certifications?view=my"}
        /></div>}
        {!hiddenCards.includes("streak") && <div style={{ order: cardOrder.indexOf("streak") }}><StatCard
          label={t("dashboard.currentStreak")}
          value={t("dashboard.streakDays", { count: stats?.currentStreak ?? 0 })}
          icon={<Flame className="h-5 w-5 text-rose-600" />}
          color="bg-rose-50"
          description={t("dashboard.seeLeaderboardDetails")}
          to="/leaderboard"
        /></div>}
      </div>

      {/* ── Chart + Activity ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Completion chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2 dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                {completionIsCount ? t("dashboard.courseCompletionsByMonth") : t("dashboard.completionRates")}
                <span title={completionDefinition} aria-label={completionDefinition} tabIndex={0} className="inline-flex rounded text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400">
                  <Info className="h-4 w-4" aria-hidden="true" />
                </span>
              </h2>
              <p className="mt-1 text-sm text-slate-500">{t("dashboard.progressSummary", { defaultValue: "A snapshot of learning progress over time" })}</p>
            </div>
            {chartData.length > 1 && (
              <div className="text-right" title={t("dashboard.periodComparison")}>
                <p className="text-sm font-semibold text-gray-800">{t("dashboard.averageValue", { value: `${currentCompletion}${completionIsCount ? "" : "%"}` })}</p>
                <p className={`text-xs ${completionChange >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                  {t(completionIsCount ? "dashboard.completionChange" : "dashboard.pointChange", { value: `${completionChange >= 0 ? "+" : ""}${completionChange}` })}
                </p>
              </div>
            )}
          </div>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={chartData} margin={{ bottom: 48 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  stroke="var(--chart-axis)"
                  interval={0}
                  angle={0}
                  textAnchor="middle"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={12}
                  tickFormatter={(name: string) =>
                    name.length > 28 ? `${name.slice(0, 27)}…` : name
                  }
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  stroke="var(--chart-axis)"
                  domain={completionIsCount ? [0, (max: number) => Math.max(4, Math.ceil(max))] : [0, 100]}
                  allowDecimals={!completionIsCount}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                  tickFormatter={(v: number) => completionIsCount ? formatNumber(v) : formatPercent(v)}
                />
                <Tooltip
                  cursor={{ fill: "var(--chart-hover)" }}
                  labelFormatter={(name) => String(name)}
                  formatter={(value: number) => [completionIsCount ? `${formatNumber(value)} ${t("dashboard.completions")}` : formatPercent(value), completionIsCount ? t("dashboard.completedCourses") : t("dashboard.completion")]}
                  {...chartTooltipProps}
                />
                <Bar
                  dataKey="completion"
                  fill="#6366f1"
                  maxBarSize={48}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-center text-sm text-gray-400">
              <p>{t("dashboard.noCompletionData")}</p>
              <Link to={isAdmin ? "/courses/new" : "/courses"} className="font-medium text-indigo-600 hover:text-indigo-700">
                {isAdmin ? t("application.createACourse") : t("application.findACourse")}
              </Link>
            </div>
          )}
          {chartData.length > 0 && (
            <div className="mt-4 border-t border-gray-100 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{completionIsCount ? t("dashboard.monthlyCompletionBreakdown") : t("dashboard.courseProgressBreakdown")}</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {chartData.slice(0, 6).map((item, index) => (
                  <li key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-gray-600" title={item.name}>{item.name}</span>
                    <span className="font-medium text-gray-900">{item.completion}{completionIsCount ? "" : "%"}</span>
                  </li>
                ))}
              </ul>
              <table className="sr-only">
                <caption>{completionIsCount ? t("dashboard.monthlyCompletionCounts") : t("dashboard.courseProgressPercentages")}</caption>
                <thead><tr><th scope="col">{t("dashboard.courseOrPeriod")}</th><th scope="col">{completionUnit}</th></tr></thead>
                <tbody>{chartData.map((item, index) => <tr key={`accessible-${item.name}-${index}`}><th scope="row">{item.name}</th><td>{item.completion}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent activity */}
        <div className="self-start rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">
              {t("dashboard.recentActivity")}
            </h2>
            <select
              aria-label={t("dashboard.activityFilterAria")}
              value={activityStatus}
              onChange={(event) => {
                setActivityStatus(event.target.value);
                setActivityPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700"
            >
              <option value="all">{t("common.all")}</option>
              <option value="in-progress">{t("myLearning.tabInProgress")}</option>
              <option value="completed">{t("dashboard.completed")}</option>
            </select>
          </div>
          {visibleActivity.length > 0 ? (
            <ul className="space-y-4">
              {visibleActivity
                .filter((e: any) => e && typeof e === "object" && e.id)
                .map((enrollment: any) => (
                <li key={enrollment.id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <div className="mt-0.5 rounded-xl bg-indigo-100 p-2">
                    <Play className="h-4 w-4 text-indigo-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-800">
                      {enrollment.courseTitle ?? enrollment.course?.title ?? enrollment.courseName ?? enrollment.course_title ?? t("dashboard.courseFallback")}
                    </p>
                    <p className="text-xs text-gray-500">
                      {t("dashboard.percentComplete", { percent: Number(enrollment.progressPercentage ?? enrollment.progress_percentage ?? enrollment.progress ?? 0) })}
                      {(enrollment.updatedAt || enrollment.updated_at) &&
                        ` \u00b7 ${formatDate(enrollment.updatedAt || enrollment.updated_at)}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-lg bg-gray-50 p-4 text-center">
              <p className="text-sm text-gray-500">{t("dashboard.noRecentActivity")}</p>
              <Link to="/my-learning" className="mt-2 inline-block text-xs font-medium text-indigo-600 hover:text-indigo-700">{t("dashboard.viewYourLearning")}</Link>
            </div>
          )}
          <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={t("dashboard.previousActivityPage")}
                disabled={activityPage <= 1}
                onClick={() => setActivityPage((page) => Math.max(1, page - 1))}
                className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 disabled:opacity-40"
              >
                {t("dashboard.previous")}
              </button>
              <span className="text-xs text-gray-500">{activityPage} / {activityPageCount}</span>
              <button
                type="button"
                aria-label={t("dashboard.nextActivityPage")}
                disabled={activityPage >= activityPageCount}
                onClick={() => setActivityPage((page) => Math.min(activityPageCount, page + 1))}
                className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 disabled:opacity-40"
              >
                {t("dashboard.next")}
              </button>
            </div>
            <Link to="/my-learning" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
              {t("common.viewAll")}
            </Link>
          </div>
        </div>
      </div>

      {/* ── Quick Links ─────────────────────────────────────────────────── */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          {t("dashboard.quickLinks")}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <QuickLink
            to={continueLearningTo}
            icon={<Play className="h-5 w-5 text-indigo-500" />}
            label={t("dashboard.continueLearning")}
          />
          <QuickLink
            to="/courses?tab=all"
            icon={<LayoutGrid className="h-5 w-5 text-sky-500" />}
            label={t("dashboard.browseCatalog")}
          />
          <QuickLink
            to="/ilt"
            icon={<CalendarDays className="h-5 w-5 text-amber-500" />}
            label={t("dashboard.upcomingIlt")}
          />
        </div>
      </div>
    </div>
  );
}
