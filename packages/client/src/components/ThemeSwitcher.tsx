import { Monitor, Moon, Sun } from "lucide-react";
import { ThemeMode, useTheme } from "@/lib/theme";
import { useTranslation } from "react-i18next";

const options: Array<{ mode: ThemeMode; labelKey: string; icon: typeof Sun }> = [
  { mode: "light", labelKey: "theme.useLight", icon: Sun },
  { mode: "dark", labelKey: "theme.useDark", icon: Moon },
  { mode: "system", labelKey: "theme.useSystem", icon: Monitor },
];

export default function ThemeSwitcher() {
  const { mode, setTheme } = useTheme();
  const { t } = useTranslation();

  return (
    <div
      className="flex items-center rounded-lg bg-gray-100 p-1 dark:bg-slate-800"
      role="group"
      aria-label={t("theme.colorTheme")}
    >
      {options.map(({ mode: option, labelKey, icon: Icon }) => {
        const active = mode === option;
        const label = t(labelKey);
        return (
          <button
            key={option}
            type="button"
            onClick={() => setTheme(option)}
            className={`rounded-md p-1.5 transition-colors ${
              active
                ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200 dark:bg-slate-950 dark:text-white dark:ring-slate-700"
                : "text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white"
            }`}
            aria-label={label}
            aria-pressed={active}
            title={label}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
