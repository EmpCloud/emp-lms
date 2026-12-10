import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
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
  PanelLeftClose,
  PanelLeftOpen,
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
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white shadow-sm">
      {initials}
    </div>
  );
}

export default function DashboardLayout() {
  const { t } = useTranslation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const sidebarRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem("emp-lms-sidebar-collapsed") === "true",
  );
  const { user, logout } = useAuthStore();

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      setIsDesktop(media.matches);
      if (media.matches) setSidebarOpen(false);
    };
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!sidebarOpen || isDesktop) return;
    const previousFocus = document.activeElement;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSidebarOpen(false);
      }
      if (event.key !== "Tab") return;
      const elements = Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex="0"]',
      ) ?? []).filter((element) => element.getClientRects().length > 0);
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.getClientRects().length > 0) {
        previousFocus.focus();
      }
    };
  }, [sidebarOpen, isDesktop]);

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

  // Match nested routes and compare the learner/admin view independently of
  // query parameter ordering, filters and pagination.
  const isItemActive = (to: string) => {
    const [path, query = ""] = to.split("?");
    if (location.pathname !== path && !location.pathname.startsWith(`${path}/`)) return false;
    if (path !== "/certifications" && path !== "/compliance") return true;
    const expectedView = new URLSearchParams(query).get("view");
    const currentView = new URLSearchParams(location.search).get("view");
    return expectedView === "my" ? currentView === "my" : !isAdmin || currentView !== "my";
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
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        ref={sidebarRef}
        id="lms-sidebar"
        role={!isDesktop && sidebarOpen ? "dialog" : undefined}
        aria-modal={!isDesktop && sidebarOpen ? true : undefined}
        aria-label={t("nav.brand")}
        inert={!isDesktop && !sidebarOpen}
        className={`lms-sidebar fixed inset-y-0 left-0 z-40 flex min-h-0 w-[min(18rem,calc(100vw-2rem))] shrink-0 flex-col border-r border-slate-200 bg-white shadow-xl transition-[width,transform] duration-200 motion-reduce:transition-none dark:border-slate-800 dark:bg-slate-900 lg:relative lg:translate-x-0 lg:shadow-none ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-[272px]"
        } ${
          sidebarOpen ? "translate-x-0" : "lms-sidebar-closed -translate-x-full"
        }`}
      >
        {/* Brand */}
        <div
          className={`flex h-20 shrink-0 items-center gap-2 border-b border-slate-100 px-4 dark:border-slate-800 ${
            sidebarCollapsed ? "lg:h-24 lg:flex-col lg:justify-center lg:px-2" : ""
          }`}
        >
          {sidebarCollapsed && (
            <div className="hidden h-10 w-10 shrink-0 rounded-xl bg-slate-50 p-1 lg:block" title={t("nav.brand")}>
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
            className={`h-14 min-w-0 flex-1 rounded-lg bg-slate-50 px-2 py-1 object-cover ${sidebarCollapsed ? "lg:hidden" : ""}`}
          />
          <button
            ref={closeButtonRef}
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label={t("nav.closeSidebar")}
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
          <button
          type="button"
          onClick={toggleSidebarCollapsed}
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-gray-500 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:text-slate-400 lg:flex"
          aria-controls="lms-navigation"
          aria-label={sidebarCollapsed ? t("nav.openSidebar") : t("nav.closeSidebar")}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? t("nav.openSidebar") : t("nav.closeSidebar")}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          )}
          </button>
        </div>

        {/* Nav links */}
        <nav id="lms-navigation" aria-label={t("nav.brand")} className={`lms-navigation min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 ${sidebarCollapsed ? "lg:px-2" : ""}`}>
          {visibleSections.map((section, sIdx) => (
            <div key={section.heading ?? `section-${sIdx}`} className={sIdx > 0 ? "mt-5" : ""}>
              {section.heading && (
                <>
                  {sidebarCollapsed && (
                    <div className="mx-3 mb-2 hidden border-t border-gray-200 dark:border-slate-700 lg:block" />
                  )}
                  <p className={`mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-500 ${sidebarCollapsed ? "lg:sr-only" : ""}`}>
                    {t(section.heading)}
                  </p>
                </>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isItemActive(item.to);
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setSidebarOpen(false)}
                        title={t(item.label)}
                        aria-label={t(item.label)}
                        aria-current={active ? "page" : undefined}
                        className={`group relative flex min-h-10 items-center rounded-xl text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 ${
                          sidebarCollapsed
                            ? "gap-2.5 px-2.5 lg:min-h-9 lg:justify-center lg:gap-0 lg:px-0"
                            : "gap-2.5 px-2.5"
                        } ${
                          active
                            ? "bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-100"
                            : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        }`}
                      >
                        {active && <span aria-hidden="true" className="absolute inset-y-2 start-0 w-[3px] rounded-e-full bg-sky-500" />}
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? "bg-sky-100 dark:bg-sky-900/50" : ""}`}>
                          <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                        <span className={`min-w-0 flex-1 py-2 leading-5 ${sidebarCollapsed ? "lg:hidden" : ""}`}>{t(item.label)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* User section */}
        <div className={`shrink-0 border-t border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40 ${sidebarCollapsed ? "lg:p-3" : ""}`}>
          <div className={`flex items-center gap-3 ${sidebarCollapsed ? "lg:flex-col lg:gap-2" : ""}`}>
            <UserAvatar firstName={firstName} lastName={lastName} />
            <div className={`min-w-0 flex-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-sm font-medium text-gray-900">{displayName}</p>
              <p className="truncate text-xs text-gray-500">{displayRole}</p>
            </div>
            <button
              onClick={logout}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              aria-label={t("nav.logout")}
              title={t("nav.logout")}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div inert={!isDesktop && sidebarOpen} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-gray-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:px-6">
          <button
            type="button"
            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label={t("nav.openSidebar")}
            aria-expanded={sidebarOpen}
            aria-controls="lms-sidebar"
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
