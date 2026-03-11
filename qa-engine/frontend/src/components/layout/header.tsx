"use client";

/**
 * Top header bar — breadcrumbs and theme toggle.
 */

import { usePathname } from "next/navigation";
import { Moon, Sun, Monitor } from "lucide-react";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";

/** Map paths to human-readable breadcrumb labels. */
const PATH_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  session: "New Session",
  sessions: "Session History",
  modules: "Modules",
  assembly: "Assembly Preview",
  integrations: "Integrations",
  export: "Export Center",
  settings: "Settings",
};

export function Header() {
  const pathname = usePathname();
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);

  // Build breadcrumb from pathname
  const segments = pathname.split("/").filter(Boolean);
  const pageLabel = PATH_LABELS[segments[0] ?? ""] ?? "QA Context Engine";

  const themeOptions = [
    { value: "light" as const, icon: Sun, label: "Light" },
    { value: "dark" as const, icon: Moon, label: "Dark" },
    { value: "system" as const, icon: Monitor, label: "System" },
  ];

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card px-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">QA Context Engine</span>
        <span className="text-muted-foreground">/</span>
        <span className="font-medium text-foreground">{pageLabel}</span>
      </div>

      {/* Theme toggle */}
      <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
        {themeOptions.map(({ value, icon: Icon, label }) => (
          <button
            key={value}
            onClick={() => setTheme(value)}
            className={cn(
              "rounded-md p-1.5 transition-colors",
              theme === value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
            title={label}
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>
    </header>
  );
}
