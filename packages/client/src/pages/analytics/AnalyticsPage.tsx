import { BarChart3, Loader2, Users, GraduationCap, TrendingUp, Target } from "lucide-react";
import { useTranslation } from "react-i18next";
import { chartTooltipProps } from "@/lib/chart-theme";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useOverviewAnalytics } from "@/api/hooks";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import PageQueryError from "@/components/PageQueryError";
import { formatNumber, formatTime, formatPercent } from "@/lib/utils";

const PIE_COLORS = ["#6366f1", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899"];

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
    <div className="flex items-center gap-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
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

export default function AnalyticsPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, error, refetch, dataUpdatedAt } = useOverviewAnalytics();
  const analytics = data?.data as any;

  if (!isAdminRole(user?.role)) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center">
        <BarChart3 className="h-12 w-12 text-gray-400" />
        <h2 className="mt-4 text-lg font-medium text-gray-900">{t("analytics.accessRestricted")}</h2>
        <p className="mt-1 text-sm text-gray-500">{t("analytics.accessRestrictedBody")}</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  if (isError) {
    return <PageQueryError title={t("application.analyticsCouldNotBeLoaded")} error={error} onRetry={() => void refetch()} />;
  }

  const stats = [
    {
      icon: GraduationCap,
      label: t("analytics.totalEnrollments"),
      value: formatNumber(analytics?.totalEnrollments ?? 0),
      color: "bg-indigo-500",
    },
    {
      icon: Target,
      label: t("analytics.completionRate"),
      value: formatPercent(analytics?.completionRate ?? 0),
      color: "bg-green-500",
    },
    {
      icon: TrendingUp,
      label: t("analytics.averageScore"),
      value: formatPercent(analytics?.avgScore ?? 0),
      color: "bg-amber-500",
    },
    {
      icon: Users,
      label: t("analytics.activeLearners"),
      value: formatNumber(analytics?.activeLearners ?? 0),
      color: "bg-cyan-500",
    },
  ];

  const completionTrend: any[] = analytics?.completionTrend ?? [];
  const topCourses: any[] = analytics?.topCourses ?? [];
  const departmentData: any[] = analytics?.enrollmentByDepartment ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BarChart3 className="h-7 w-7 text-brand-600" />
          <h1 className="text-2xl font-bold text-gray-900">{t("analytics.title")}</h1>
        </div>
        <p className="text-xs text-gray-500">
          {t("dashboard.updatedAt", { time: formatTime(new Date(dataUpdatedAt)) })}
        </p>
      </div>

      <div className="sr-only" aria-label={t("application.analyticsChartDataTables")}>
        <table>
          <caption>{t("analytics.completionTrend")}</caption>
          <thead><tr><th scope="col">{t("dashboard.period")}</th><th scope="col">{t("dashboard.completions")}</th></tr></thead>
          <tbody>{completionTrend.map((item: any, index: number) => <tr key={`trend-${index}`}><th scope="row">{item.name ?? item.month}</th><td>{item.completion ?? item.completions ?? 0}</td></tr>)}</tbody>
        </table>
        <table>
          <caption>{t("application.topCoursesByEnrollment")}</caption>
          <thead><tr><th scope="col">{t("dashboard.courseFallback")}</th><th scope="col">{t("dashboard.enrollments")}</th></tr></thead>
          <tbody>{topCourses.map((item: any, index: number) => <tr key={`course-${index}`}><th scope="row">{item.name ?? item.title}</th><td>{item.enrollments ?? 0}</td></tr>)}</tbody>
        </table>
      </div>

      {/* Stats Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Completion Trend */}
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-gray-900">{t("analytics.completionTrend")}</h2>
          <div className="h-72">
            {completionTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={completionTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="var(--chart-axis)" />
                  <YAxis tick={{ fontSize: 12 }} stroke="var(--chart-axis)" allowDecimals={false} />
                  <Tooltip {...chartTooltipProps} />
                  <Line
                    type="monotone"
                    dataKey="completions"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#6366f1" }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                {t("analytics.noCompletionData")}
              </div>
            )}
          </div>
        </div>

        {/* Top Courses */}
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-gray-900">{t("analytics.topCourses")}</h2>
          <div className="h-72">
            {topCourses.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCourses} layout="vertical" margin={{ left: 16, right: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis type="number" tick={{ fontSize: 12 }} stroke="var(--chart-axis)" allowDecimals={false} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={190}
                    tick={{ fontSize: 11 }}
                    stroke="var(--chart-axis)"
                    interval={0}
                    tickFormatter={(name: string) =>
                      name.length > 24 ? `${name.slice(0, 23)}…` : name
                    }
                  />
                  <Tooltip
                    cursor={{ fill: "var(--chart-hover)" }}
                    labelFormatter={(name) => String(name)}
                    {...chartTooltipProps}
                  />
                  <Bar dataKey="enrollments" fill="#6366f1" radius={[0, 4, 4, 0]} name={t("analytics.enrollments")} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                {t("analytics.noCourseEnrollments")}
              </div>
            )}
          </div>
        </div>

        {/* Enrollment by Department */}
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-gray-900">{t("analytics.enrollmentByDepartment")}</h2>
          <div className="h-72">
            {departmentData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    stroke="var(--chart-grid)"
                    data={departmentData}
                    dataKey="count"
                    nameKey="department"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ department, percent, x, y, textAnchor }: any) => (
                      <text x={x} y={y} textAnchor={textAnchor} fill="var(--chart-tooltip-text)" dominantBaseline="central">
                        {`${department} (${formatPercent((percent ?? 0) * 100)})`}
                      </text>
                    )}
                  >
                    {departmentData.map((_: any, i: number) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...chartTooltipProps} />
                  <Legend formatter={(value) => <span style={{ color: "var(--chart-tooltip-text)" }}>{value}</span>} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                {t("analytics.noDepartmentData")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
