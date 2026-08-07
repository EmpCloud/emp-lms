import React, { Suspense, lazy, useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore, extractSSOToken } from "@/lib/auth-store";
import { apiPost } from "@/api/client";
import DashboardLayout from "@/components/layout/DashboardLayout";

// ---------- Lazy-loaded pages ----------
const LoginPage = lazy(() => import("@/pages/auth/LoginPage"));
const DashboardPage = lazy(() => import("@/pages/dashboard/DashboardPage"));
// CourseListPage is the real admin-aware catalog (renders the "Create Course"
// button for admins). CourseFormPage is the real create/edit form that
// switches modes based on the :id route param. The old stub pages
// (CourseCatalogPage, CourseCreatePage, CourseEditPage) have been retired.
const CourseListPage = lazy(() => import("@/pages/courses/CourseListPage"));
const CourseFormPage = lazy(() => import("@/pages/courses/CourseFormPage"));
const CourseDetailPage = lazy(() => import("@/pages/courses/CourseDetailPage"));
const CourseBuilderPage = lazy(() => import("@/pages/courses/CourseBuilderPage"));
const LearnerRuntimePage = lazy(() => import("@/pages/courses/LearnerRuntimePage"));
const MyLearningPage = lazy(() => import("@/pages/courses/MyLearningPage"));
const LearningPathsPage = lazy(() => import("@/pages/learning-paths/LearningPathsPage"));
const LearningPathDetailPage = lazy(() => import("@/pages/learning-paths/LearningPathDetailPage"));
const QuizManagePage = lazy(() => import("@/pages/quizzes/QuizManagePage"));
const QuizAttemptPage = lazy(() => import("@/pages/quizzes/QuizAttemptPage"));
const ScormPlayerPage = lazy(() => import("@/pages/scorm/ScormPlayerPage"));
const CertificationsPage = lazy(() => import("@/pages/certifications/CertificationsPage"));
const CompliancePage = lazy(() => import("@/pages/compliance/CompliancePage"));
const ILTPage = lazy(() => import("@/pages/ilt/ILTPage"));
const ILTSessionDetailPage = lazy(() => import("@/pages/ilt/ILTSessionDetailPage"));
const UsersPage = lazy(() => import("@/pages/admin/UsersPage"));
const AnalyticsPage = lazy(() => import("@/pages/analytics/AnalyticsPage"));
const MarketplacePage = lazy(() => import("@/pages/marketplace/MarketplacePage"));
const DiscussionsPage = lazy(() => import("@/pages/courses/DiscussionsPage"));
const BulkEnrollPage = lazy(() => import("@/pages/courses/BulkEnrollPage"));
const SettingsPage = lazy(() => import("@/pages/settings/SettingsPage"));
const LeaderboardPage = lazy(() => import("@/pages/dashboard/LeaderboardPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

// ---------- Spinner fallback ----------
function LoadingSpinner() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[40vh] w-full flex-col items-center justify-center gap-3 p-6"
    >
      <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-hidden="true" />
      <p className="text-sm font-medium text-gray-600">Loading page…</p>
    </div>
  );
}

// ---------- SSO Gate ----------
function SSOGate({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const login = useAuthStore((s) => s.login);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const ssoToken = extractSSOToken();
    if (!ssoToken) {
      setChecking(false);
      return;
    }

    let cancelled = false;

    // Timeout to prevent infinite loading if the API is unreachable
    const timeout = setTimeout(() => {
      if (!cancelled) {
        cancelled = true;
        console.error("SSO exchange timed out after 10s");
        toast.error(t("auth.ssoTimeout"));
        setChecking(false);
      }
    }, 10000);

    (async () => {
      try {
        const res = await apiPost<{
          user: Parameters<typeof login>[0];
          tokens: { accessToken: string; refreshToken: string };
          accessToken?: string;
          refreshToken?: string;
        }>("/auth/sso", { token: ssoToken });

        if (cancelled) return;
        clearTimeout(timeout);

        if (res.success && res.data) {
          const accessToken = res.data.tokens?.accessToken || res.data.accessToken!;
          const refreshToken = res.data.tokens?.refreshToken || res.data.refreshToken!;
          login(res.data.user, { accessToken, refreshToken });
          toast.success(t("auth.ssoSuccess"));
          // Use window.location.replace instead of navigate to ensure
          // ProtectedRoute sees the updated auth state from localStorage
          // after a full page load (avoids race with zustand hydration)
          window.location.replace("/dashboard");
          return;
        }
      } catch (err: any) {
        if (cancelled) return;
        clearTimeout(timeout);
        const message = err?.response?.data?.error?.message || t("auth.ssoFailed");
        console.error("SSO exchange failed:", err);
        toast.error(message);
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (checking) return <LoadingSpinner />;
  return <>{children}</>;
}

// ---------- Protected Route ----------
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

// ---------- Root redirect ----------
function RootRedirect() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />;
}

const ROUTE_TITLES: Array<[RegExp, string]> = [
  [/^\/dashboard$/, "Dashboard"],
  [/^\/courses\/new$/, "Create Course"],
  [/^\/courses\/[^/]+\/edit$/, "Edit Course"],
  [/^\/courses\/[^/]+\/builder$/, "Course Builder"],
  [/^\/courses\/[^/]+\/learn$/, "Course Learning"],
  [/^\/courses\/[^/]+$/, "Course Details"],
  [/^\/courses$/, "Courses"],
  [/^\/my-learning$/, "My Learning"],
  [/^\/learning-paths\/[^/]+$/, "Learning Path"],
  [/^\/learning-paths$/, "Learning Paths"],
  [/^\/quizzes\/manage$/, "Quiz Management"],
  [/^\/quizzes\/[^/]+/, "Quiz"],
  [/^\/certifications$/, "Certifications"],
  [/^\/compliance$/, "Compliance"],
  [/^\/ilt\/[^/]+$/, "Live Training Session"],
  [/^\/ilt$/, "Live Training"],
  [/^\/analytics$/, "Analytics"],
  [/^\/marketplace$/, "Marketplace"],
  [/^\/discussions$/, "Discussions"],
  [/^\/bulk-enroll$/, "Bulk Enrollment"],
  [/^\/settings$/, "Settings"],
  [/^\/users$/, "Users"],
  [/^\/leaderboard$/, "Leaderboard"],
  [/^\/login$/, "Sign In"],
];

function RouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = ROUTE_TITLES.find(([pattern]) => pattern.test(pathname))?.[1];
    document.title = page ? `${page} — EMP LMS` : "EMP LMS — Learning Management System";
  }, [pathname]);
  return null;
}

// ---------- App ----------
export default function App() {
  return (
    <SSOGate>
      <Suspense fallback={<LoadingSpinner />}>
        <RouteTitle />
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* Root redirect */}
          <Route path="/" element={<RootRedirect />} />

          {/* Protected routes inside DashboardLayout */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/courses" element={<CourseListPage />} />
            <Route path="/courses/new" element={<CourseFormPage />} />
            <Route path="/courses/create" element={<Navigate to="/courses/new" replace />} />
            <Route path="/courses/:id" element={<CourseDetailPage />} />
            <Route path="/courses/:id/edit" element={<CourseFormPage />} />
            <Route path="/courses/:id/builder" element={<CourseBuilderPage />} />
            <Route path="/courses/:id/learn" element={<LearnerRuntimePage />} />
            <Route path="/my-learning" element={<MyLearningPage />} />
            <Route path="/learning-paths" element={<LearningPathsPage />} />
            <Route path="/learning-paths/new" element={<Navigate to="/learning-paths?create=1" replace />} />
            <Route path="/learning-paths/:id" element={<LearningPathDetailPage />} />
            <Route path="/quizzes/manage" element={<QuizManagePage />} />
            {/* /quizzes/:id routes to the runner — the old QuizPage was an
                unimplemented "Coming soon" stub, so Start/View went nowhere. */}
            <Route path="/quizzes/:id" element={<QuizAttemptPage />} />
            <Route path="/quizzes/:id/attempt" element={<QuizAttemptPage />} />
            <Route path="/scorm/:packageId" element={<ScormPlayerPage />} />
            <Route path="/certifications" element={<CertificationsPage />} />
            <Route path="/compliance" element={<CompliancePage />} />
            <Route path="/ilt" element={<ILTPage />} />
            <Route path="/ilt/new" element={<Navigate to="/ilt?create=1" replace />} />
            <Route path="/ilt/:id" element={<ILTSessionDetailPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/discussions" element={<DiscussionsPage />} />
            <Route path="/bulk-enroll" element={<BulkEnrollPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
          </Route>

          {/* 404 catch-all */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </SSOGate>
  );
}
