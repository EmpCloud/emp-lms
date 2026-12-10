import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "emp-lms-theme";
const THEME_EVENT = "emp-lms-theme-change";

function isThemeMode(value: string | null): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

export function getThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return isThemeMode(stored) ? stored : "system";
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode !== "system") return mode;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(mode: ThemeMode) {
  const resolved = resolveTheme(mode);
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.style.colorScheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    "content",
    resolved === "dark" ? "#020617" : "#f9fafb",
  );
}

export function initializeTheme() {
  if (typeof window === "undefined") return;
  applyTheme(getThemeMode());

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (getThemeMode() === "system") {
      applyTheme("system");
      window.dispatchEvent(new Event(THEME_EVENT));
    }
  });
}

export function setThemeMode(mode: ThemeMode) {
  window.localStorage.setItem(STORAGE_KEY, mode);
  applyTheme(mode);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(getThemeMode);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme(getThemeMode()));

  useEffect(() => {
    const sync = () => {
      const nextMode = getThemeMode();
      setMode(nextMode);
      setResolvedTheme(resolveTheme(nextMode));
    };
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  return { mode, resolvedTheme, setTheme: setThemeMode };
}
