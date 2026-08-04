import { Monitor, Moon, Sun } from "lucide-react";
import { ThemeMode, useTheme } from "@/lib/theme";

const options: Array<{ mode: ThemeMode; label: string; icon: typeof Sun }> = [
  { mode: "light", label: "Use light theme", icon: Sun },
  { mode: "dark", label: "Use dark theme", icon: Moon },
  { mode: "system", label: "Use system theme", icon: Monitor },
];

export default function ThemeSwitcher() {
  const { mode, setTheme } = useTheme();

  return (
    <div
      className="flex items-center rounded-lg bg-gray-100 p-1 dark:bg-slate-800"
      role="group"
      aria-label="Color theme"
    >
      {options.map(({ mode: option, label, icon: Icon }) => {
        const active = mode === option;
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
