import { Suspense, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Library,
  Route,
  Award,
  ShieldCheck,
  Video,
  ClipboardCheck,
  Trophy,
  ShoppingBag,
  BarChart3,
  Settings,
  Users,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import { BackToDashboard } from "@/components/BackToDashboard";
import RouteErrorBoundary from "@/components/RouteErrorBoundary";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import LoadingSpinner from "@/components/LoadingSpinner";

interface NavItem {
  // i18n key under the `nav` namespace, resolved via t() at render.
  label: string;
  to: string;
  icon: React.ElementType;
  // When true, shown only to admins
  adminOnly?: boolean;
  // When true, shown to everyone EXCEPT admins (e.g. the single "Certifications"
  // item for employees — admins see "My Certifications" + "Manage Certifications" instead)
  employeeOnly?: boolean;
  // end: match the URL exactly (including query string) for active state
  end?: boolean;
}

interface NavSection {
  heading?: string;
  items: NavItem[];
}

// Nav is split into clearly-scoped sections so admins can quickly tell their
// personal learner view apart from admin-only management tools.
// For Certifications and Compliance, admins get TWO items — a "My ___" view
// (their own records) and a "Manage ___" view (org-wide admin dashboard).
// `label` and `heading` hold i18n keys under the `nav` namespace; they're
// resolved via t() at render so the whole sidebar re-renders on language change.
const navSections: NavSection[] = [
  {
    items: [{ label: "nav.dashboard", to: "/dashboard", icon: LayoutDashboard }],
  },
  {
    heading: "nav.secMyLearning",
    items: [
      { label: "nav.myLearning", to: "/my-learning", icon: BookOpen },
      { label: "nav.courseCatalog", to: "/courses", icon: Library },
      { label: "nav.learningPaths", to: "/learning-paths", icon: Route },
      { label: "nav.liveTraining", to: "/ilt", icon: Video },
      // Employee-only single entry
      { label: "nav.certifications", to: "/certifications", icon: Award, employeeOnly: true },
      { label: "nav.compliance", to: "/compliance", icon: ShieldCheck, employeeOnly: true },
      // Admin-only: personal views (force ?view=my)
      { label: "nav.myCertifications", to: "/certifications?view=my", icon: Award, adminOnly: true },
      { label: "nav.myCompliance", to: "/compliance?view=my", icon: ShieldCheck, adminOnly: true },
      { label: "nav.leaderboard", to: "/leaderboard", icon: Trophy },
      { label: "nav.marketplace", to: "/marketplace", icon: ShoppingBag },
    ],
  },
  {
    heading: "nav.secAdministration",
    items: [
      { label: "nav.analytics", to: "/analytics", icon: BarChart3, adminOnly: true },
      { label: "nav.manageCertifications", to: "/certifications", icon: Award, adminOnly: true },
      { label: "nav.manageCompliance", to: "/compliance", icon: ShieldCheck, adminOnly: true },
      { label: "nav.manageQuizzes", to: "/quizzes/manage", icon: ClipboardCheck, adminOnly: true },
      { label: "nav.users", to: "/users", icon: Users, adminOnly: true },
    ],
  },
  {
    heading: "nav.secAccount",
    items: [{ label: "nav.settings", to: "/settings", icon: Settings }],
  },
];

function UserAvatar({ firstName, lastName }: { firstName: string; lastName: string }) {
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
      {initials}
    </div>
  );
}

export default function DashboardLayout() {
  const { t } = useTranslation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem("emp-lms-sidebar-collapsed") === "true",
  );
  const { user, logout } = useAuthStore();

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((collapsed) => {
      const nextValue = !collapsed;
      window.localStorage.setItem("emp-lms-sidebar-collapsed", String(nextValue));
      return nextValue;
    });
  };

  const isAdmin = isAdminRole(user?.role);
  const location = useLocation();
  const visibleSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.adminOnly && !isAdmin) return false;
        if (item.employeeOnly && isAdmin) return false;
        return true;
      }),
    }))
    .filter((section) => section.items.length > 0);

  // Split a "/path?view=my" into pathname + search so we can match both parts
  // when deciding which nav item is active. Without this, "Manage Certifications"
  // (/certifications) and "My Certifications" (/certifications?view=my) would
  // both highlight on either URL.
  const isItemActive = (to: string) => {
    const [path, query = ""] = to.split("?");
    if (location.pathname !== path) return false;
    const currentQuery = location.search.replace(/^\?/, "");
    if (!query) return !currentQuery.includes("view=");
    return currentQuery === query;
  };

  const firstName = user?.firstName ?? "";
  const lastName = user?.lastName ?? "";
  const displayName = `${firstName} ${lastName}`.trim() || t("nav.userFallback");
  // Prefer a translated role label; fall back to a prettified version of the
  // raw role for any role not in the `roles` namespace.
  const prettifyRole = (r: string) =>
    r.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const displayRole = user?.role
    ? t(`roles.${user.role}`, { defaultValue: prettifyRole(user.role) })
    : t("nav.defaultRole");

  return (
    <div className="fixed inset-0 flex h-dvh min-h-0 overflow-hidden bg-gray-50 dark:bg-slate-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`lms-sidebar fixed inset-y-0 left-0 z-40 flex min-h-0 w-64 shrink-0 flex-col border-r border-gray-200 bg-white transition-[width,transform] duration-200 dark:border-slate-800 dark:bg-slate-900 lg:relative lg:translate-x-0 ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-64"
        } ${
          sidebarOpen ? "translate-x-0" : "lms-sidebar-closed -translate-x-full"
        }`}
      >
        {/* Brand */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-gray-200 dark:border-slate-800 ${
            sidebarCollapsed ? "lg:justify-center lg:px-3" : "px-4"
          }`}
        >
          {sidebarCollapsed && (
            <div className="hidden h-10 w-10 lg:block" title={t("nav.brand")}>
              <img
                src="/branding/emp-learning-management-training-icon.webp"
                alt={t("nav.brand")}
                className="h-full w-full object-contain"
              />
            </div>
          )}
          <img
            src="/branding/emp-learning-management-training-logo.png"
            alt={t("nav.brand")}
            className={`h-auto w-[190px] max-w-none object-contain ${sidebarCollapsed ? "lg:hidden" : ""}`}
          />
          <button
            className="ml-auto lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label={t("nav.closeSidebar")}
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          className="absolute -end-3 top-1/2 z-50 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 lg:flex"
          aria-label={sidebarCollapsed ? t("nav.openSidebar") : t("nav.closeSidebar")}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? t("nav.openSidebar") : t("nav.closeSidebar")}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {/* Nav links */}
        <nav className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 ${sidebarCollapsed ? "lg:px-2" : ""}`}>
          {visibleSections.map((section, sIdx) => (
            <div key={section.heading ?? `section-${sIdx}`} className={sIdx > 0 ? "mt-5" : ""}>
              {section.heading && (
                <>
                  {sidebarCollapsed && (
                    <div className="mx-3 mb-2 hidden border-t border-gray-200 dark:border-slate-700 lg:block" />
                  )}
                  <p className={`mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                    {t(section.heading)}
                  </p>
                </>
              )}
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const active = isItemActive(item.to);
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        onClick={() => setSidebarOpen(false)}
                        title={sidebarCollapsed ? t(item.label) : undefined}
                        aria-label={sidebarCollapsed ? t(item.label) : undefined}
                        className={`flex items-center rounded-lg py-2 text-sm font-medium transition-colors ${
                          sidebarCollapsed
                            ? "gap-3 px-3 lg:justify-center lg:gap-0 lg:px-2"
                            : "gap-3 px-3"
                        } ${
                          active
                            ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-200 dark:ring-1 dark:ring-indigo-700/60"
                            : "text-gray-700 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                        }`}
                      >
                        <item.icon className="h-5 w-5 flex-shrink-0" />
                        <span className={sidebarCollapsed ? "lg:hidden" : ""}>{t(item.label)}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* User section */}
        <div className={`shrink-0 border-t border-gray-200 p-4 ${sidebarCollapsed ? "lg:p-3" : ""}`}>
          <div className={`flex items-center gap-3 ${sidebarCollapsed ? "lg:flex-col lg:gap-2" : ""}`}>
            <UserAvatar firstName={firstName} lastName={lastName} />
            <div className={`min-w-0 flex-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-sm font-medium text-gray-900">{displayName}</p>
              <p className="truncate text-xs text-gray-500">{displayRole}</p>
            </div>
            <button
              onClick={logout}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              aria-label={t("nav.logout")}
              title={t("nav.logout")}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-gray-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:px-6">
          <button
            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label={t("nav.openSidebar")}
          >
            <Menu className="h-6 w-6" />
          </button>
          <BackToDashboard />
          <div className="flex-1" />
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <LanguageSwitcher />
            <span className="hidden text-sm text-gray-600 sm:inline">{user?.orgName}</span>
            <div className="lg:hidden">
              <UserAvatar firstName={firstName} lastName={lastName} />
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 lg:p-6">
          <RouteErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<LoadingSpinner />}>
              <Outlet />
            </Suspense>
          </RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
}
