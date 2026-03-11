"use client";

/**
 * Settings page — API key, theme, defaults, integration credentials.
 *
 * Phase 1: Theme toggle (functional) and placeholder for API key.
 * Phase 3: Full settings implementation with encrypted API key storage.
 */

import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { Moon, Sun, Monitor, Key, Palette, Sliders } from "lucide-react";

export default function SettingsPage() {
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);

  const themeOptions = [
    { value: "light" as const, icon: Sun, label: "Light" },
    { value: "dark" as const, icon: Moon, label: "Dark" },
    { value: "system" as const, icon: Monitor, label: "System" },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure your QA Context Engine preferences.
        </p>
      </div>

      {/* Theme section */}
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <Palette className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-base font-medium text-card-foreground">Theme</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose your preferred colour scheme.
        </p>
        <div className="mt-4 flex gap-3">
          {themeOptions.map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              onClick={() => setTheme(value)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors",
                theme === value
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* API Key section */}
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <Key className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-base font-medium text-card-foreground">Anthropic API Key</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Your API key is encrypted at rest using AES-256-GCM.
        </p>
        <div className="mt-4">
          <input
            type="password"
            placeholder="sk-ant-..."
            disabled
            className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            API key management will be available in Phase 3.
          </p>
        </div>
      </section>

      {/* Defaults section */}
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <Sliders className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-base font-medium text-card-foreground">Default Preferences</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Set default role and workflow for new sessions.
        </p>
        <p className="mt-4 text-xs text-muted-foreground">
          Default preferences will be available in Phase 3.
        </p>
      </section>
    </div>
  );
}
