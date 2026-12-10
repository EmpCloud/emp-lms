import { localizedError } from "@/lib/localized-error";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Settings,
  Save,
  Loader2,
  Bell,
  GraduationCap,
  Monitor,
  Globe,
  Clock,
  Check,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { apiGet, apiPut } from "@/api/client";
import { useCategories } from "@/api/hooks";
import { useAuthStore, isAdminRole } from "@/lib/auth-store";
import { useTheme } from "@/lib/theme";
import CourseCategoriesSection from "./CourseCategoriesSection";

interface Preferences {
  emailNotifications: boolean;
  pushNotifications: boolean;
  weeklyDigest: boolean;
  courseCompletionAlerts: boolean;
  preferredDifficulty: string;
  preferredCategories: string[];
  language: string;
  timezone: string;
  compactView: boolean;
  darkMode: boolean;
}

const DEFAULT_PREFS: Preferences = {
  emailNotifications: true,
  pushNotifications: true,
  weeklyDigest: false,
  courseCompletionAlerts: true,
  preferredDifficulty: "intermediate",
  preferredCategories: [],
  language: "en",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  compactView: false,
  darkMode: false,
};

const DIFFICULTY_OPTIONS = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "ar", label: "العربية" },
  { value: "pt", label: "Portuguese" },
  { value: "ja", label: "日本語" },
  { value: "zh", label: "中文" },
];

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-gray-900">{label}</p>
        {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
          checked ? "bg-indigo-600" : "bg-gray-200"
        }`}
      >
        <span
          className={`pointer-events-none absolute top-0.5 inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform dark:bg-slate-100 ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </label>
  );
}

function SectionCard({
  icon: Icon,
  title,
  description,
  iconBg,
  iconColor,
  children,
}: {
  icon: React.ComponentType<any>;
  title: string;
  description?: string;
  iconBg: string;
  iconColor: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-gray-100 px-6 py-4">
        <div className={`rounded-lg p-2 ${iconBg}`}>
          <Icon className={`h-4 w-4 ${iconColor}`} />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
        </div>
      </div>
      <div className="p-6">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const { t, i18n } = useTranslation();
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFS);
  const [savedPrefs, setSavedPrefs] = useState<Preferences>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasReviewedAll, setHasReviewedAll] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const { data: catData } = useCategories();
  const categories: any[] = catData?.data ?? [];
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminRole(user?.role);

  useEffect(() => {
    const language = i18n.resolvedLanguage || i18n.language || "en";
    setPrefs((prev) => (prev.language === language ? prev : { ...prev, language }));
  }, [i18n.language, i18n.resolvedLanguage]);

  // Only enable Save once the user has scrolled past the last section.
  // The layout's <main> has overflow-y-auto, so we need to find that scroll
  // container and listen on it rather than the window. When the sentinel is
  // within ~40px of the top of its scroll container (the bottom of the
  // visible area has reached the sentinel), the user has reached the end.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    // Walk up the DOM to find the nearest scrollable ancestor.
    let scrollParent: HTMLElement | null = el.parentElement;
    while (scrollParent && scrollParent !== document.body) {
      const style = getComputedStyle(scrollParent);
      const overflowY = style.overflowY;
      if ((overflowY === "auto" || overflowY === "scroll") && scrollParent.scrollHeight > scrollParent.clientHeight) {
        break;
      }
      scrollParent = scrollParent.parentElement;
    }

    const check = () => {
      const rect = el.getBoundingClientRect();
      // Reached the end when the sentinel is at or above the viewport bottom
      const viewportBottom = window.innerHeight;
      if (rect.top <= viewportBottom) {
        setHasReviewedAll(true);
      }
    };

    // Initial check — in case the page is short enough to already be at the end.
    check();

    const target: HTMLElement | Window = scrollParent ?? window;
    target.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      target.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await apiGet<Partial<Preferences>>("/users/me/preferences");
      const loaded = { ...DEFAULT_PREFS, ...(response.data ?? {}) };
      setPrefs(loaded);
      setSavedPrefs(loaded);
    } catch (error: any) {
      const message =
        localizedError(error, t("settings.loadFailed", { defaultValue: "Failed to load preferences" }));
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadPreferences();
  }, [loadPreferences]);

  const isDirty = useMemo(
    () => JSON.stringify(prefs) !== JSON.stringify(savedPrefs),
    [prefs, savedPrefs],
  );

  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    if (key === "language") void i18n.changeLanguage(String(value));
  };

  const toggleCategory = (catId: string) => {
    setPrefs((prev) => ({
      ...prev,
      preferredCategories: prev.preferredCategories.includes(catId)
        ? prev.preferredCategories.filter((c) => c !== catId)
        : [...prev.preferredCategories, catId],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiPut("/users/me/preferences", prefs);
      setSavedPrefs(prefs);
      toast.success(t("settings.saved"));
    } catch {
      toast.error(t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100";

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6 pb-6 sm:pb-24">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50">
          <Settings className="h-6 w-6 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t("settings.title")}</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {t("settings.subtitle")}
          </p>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="text-sm font-semibold text-red-900">
                {t("settings.loadFailed", { defaultValue: "Failed to load preferences" })}
              </p>
              <p className="mt-0.5 text-sm text-red-700">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadPreferences()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", { defaultValue: "Retry" })}
          </button>
        </div>
      )}

      {/* ── Notification Preferences ─────────────────────────────────── */}
      <SectionCard
        icon={Bell}
        title={t("settings.notifications.title")}
        description={t("settings.notifications.subtitle")}
        iconBg="bg-indigo-100"
        iconColor="text-indigo-600"
      >
        <div className="divide-y divide-gray-100">
          <Toggle
            label={t("settings.notifications.emailLabel")}
            description={t("settings.notifications.emailDesc")}
            checked={prefs.emailNotifications}
            onChange={(v) => update("emailNotifications", v)}
          />
          <Toggle
            label={t("settings.notifications.pushLabel")}
            description={t("settings.notifications.pushDesc")}
            checked={prefs.pushNotifications}
            onChange={(v) => update("pushNotifications", v)}
          />
          <Toggle
            label={t("settings.notifications.digestLabel")}
            description={t("settings.notifications.digestDesc")}
            checked={prefs.weeklyDigest}
            onChange={(v) => update("weeklyDigest", v)}
          />
          <Toggle
            label={t("settings.notifications.completionLabel")}
            description={t("settings.notifications.completionDesc")}
            checked={prefs.courseCompletionAlerts}
            onChange={(v) => update("courseCompletionAlerts", v)}
          />
        </div>
      </SectionCard>

      {/* ── Learning Preferences ─────────────────────────────────────── */}
      <SectionCard
        icon={GraduationCap}
        title={t("settings.learning.title")}
        description={t("settings.learning.subtitle")}
        iconBg="bg-emerald-100"
        iconColor="text-emerald-600"
      >
        <div className="space-y-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              {t("settings.learning.preferredDifficulty")}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTY_OPTIONS.map((o) => {
                const selected = prefs.preferredDifficulty === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => update("preferredDifficulty", o.value)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                      selected
                        ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {t(`settings.difficulty.${o.value}`, { defaultValue: o.label })}
                  </button>
                );
              })}
            </div>
          </div>

          {categories.length > 0 && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                {t("settings.learning.preferredCategories")}
              </label>
              <p className="mb-2 text-xs text-gray-500">
                {t("settings.learning.categoriesHint")}
              </p>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c: any) => c && typeof c === "object" && c.id)
                  .map((cat: any) => {
                    const selected = prefs.preferredCategories.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                          selected
                            ? "border-indigo-300 bg-indigo-600 text-white"
                            : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        {cat.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      {/* ── Display Preferences ──────────────────────────────────────── */}
      <SectionCard
        icon={Monitor}
        title={t("settings.display.title")}
        description={t("settings.display.subtitle")}
        iconBg="bg-amber-100"
        iconColor="text-amber-600"
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">{t("settings.display.language")}</label>
              <div className="relative">
                <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <select
                  value={prefs.language}
                  aria-label={t("settings.display.language")}
                  onChange={(e) => update("language", e.target.value)}
                  className={`${inputCls} pl-9`}
                >
                  {LANGUAGE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {t(`settings.language.${o.value}`, { defaultValue: o.label })}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">{t("settings.display.timezone")}</label>
              <div className="relative">
                <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={prefs.timezone}
                  aria-label={t("settings.display.timezone")}
                  onChange={(e) => update("timezone", e.target.value)}
                  className={`${inputCls} pl-9`}
                  placeholder={t("settings.display.timezonePlaceholder")}
                />
              </div>
            </div>
          </div>

          <div className="divide-y divide-gray-100 border-t border-gray-100 pt-2">
            <Toggle
              label={t("settings.display.compactLabel")}
              description={t("settings.display.compactDesc")}
              checked={prefs.compactView}
              onChange={(v) => update("compactView", v)}
            />
            <Toggle
              label={t("settings.display.darkLabel")}
              description={t("settings.display.darkDesc")}
              checked={resolvedTheme === "dark"}
              onChange={(v) => {
                update("darkMode", v);
                setTheme(v ? "dark" : "light");
              }}
            />
          </div>
        </div>
      </SectionCard>

      {/* ── Course Categories (admins only) ──────────────────────────── */}
      {isAdmin && <CourseCategoriesSection />}

      {/* Sentinel — flips hasReviewedAll to true when it scrolls into view */}
      <div ref={sentinelRef} aria-hidden className="h-1" />

      {/* ── Sticky Save Bar ──────────────────────────────────────────── */}
      <div className="-mx-6 border-t border-gray-100 bg-white/95 px-6 py-4 shadow-[0_-8px_24px_-16px_rgba(15,23,42,0.45)] backdrop-blur dark:border-slate-700 dark:bg-slate-950/90 dark:shadow-[0_-10px_30px_-14px_rgba(0,0,0,0.8)] sm:sticky sm:bottom-0 sm:z-20">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <p className="text-xs text-gray-500">
            {loadError
              ? t("settings.loadBeforeSave", { defaultValue: "Preferences could not be loaded. Retry before saving." })
              : isDirty
              ? t("settings.unsavedHint", { defaultValue: "You have unsaved changes." })
              : t("settings.savedHint", { defaultValue: "Your preferences are up to date." })}
          </p>
          <button
            onClick={handleSave}
            disabled={loading || saving || !!loadError || !isDirty}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {t("settings.savePreferences")}
          </button>
        </div>
      </div>
    </div>
  );
}
