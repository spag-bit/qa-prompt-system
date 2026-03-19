"use client";

/**
 * Settings page — API key, theme, defaults.
 *
 * API key is encrypted at rest (AES-256-GCM) via the backend settings API.
 * Theme persists client-side via Zustand + localStorage.
 * Default role/workflow are stored in backend settings.
 */

import { useState, useEffect, useCallback } from "react";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { api, ApiRequestError } from "@/lib/api-client";
import { ROLES, WORKFLOWS, getRolesGrouped, ROLE_GROUP_ORDER } from "@/lib/constants";
import {
  Moon,
  Sun,
  Monitor,
  Key,
  Palette,
  Sliders,
  Eye,
  EyeOff,
  Loader2,
  Check,
  AlertCircle,
} from "lucide-react";

interface Setting {
  id: string;
  key: string;
  value: string;
  isEncrypted: boolean;
  updatedAt: string;
}

interface SettingsResponse {
  data: Setting[];
}

export default function SettingsPage() {
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);

  // API Key state
  const [apiKey, setApiKey] = useState("");
  const [currentApiKeyMasked, setCurrentApiKeyMasked] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeySaving, setApiKeySaving] = useState(false);
  const [apiKeyMessage, setApiKeyMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Default preferences state
  const [defaultRole, setDefaultRole] = useState("");
  const [defaultWorkflow, setDefaultWorkflow] = useState("");
  const [defaultsSaving, setDefaultsSaving] = useState(false);
  const [defaultsMessage, setDefaultsMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const groupedRoles = getRolesGrouped();

  // Load current settings on mount
  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await api.get("settings").json<SettingsResponse>();
        for (const setting of response.data) {
          if (setting.key === "anthropic_api_key") {
            setCurrentApiKeyMasked(setting.value);
          } else if (setting.key === "default_role") {
            setDefaultRole(setting.value);
          } else if (setting.key === "default_workflow") {
            setDefaultWorkflow(setting.value);
          }
        }
      } catch {
        // Settings not yet created — that's fine
      }
    }
    loadSettings();
  }, []);

  // Save API key
  const handleSaveApiKey = useCallback(async () => {
    if (!apiKey.trim()) return;

    setApiKeySaving(true);
    setApiKeyMessage(null);

    try {
      const response = await api
        .put("settings/anthropic_api_key", { json: { value: apiKey.trim() } })
        .json<{ data: Setting; message: string }>();

      setCurrentApiKeyMasked(response.data.value);
      setApiKey("");
      setShowApiKey(false);
      setApiKeyMessage({ type: "success", text: "API key saved and encrypted" });
      setTimeout(() => setApiKeyMessage(null), 3000);
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : "Failed to save API key";
      setApiKeyMessage({ type: "error", text: message });
    } finally {
      setApiKeySaving(false);
    }
  }, [apiKey]);

  // Save default preferences
  const handleSaveDefaults = useCallback(async () => {
    setDefaultsSaving(true);
    setDefaultsMessage(null);

    try {
      const promises = [];
      if (defaultRole) {
        promises.push(api.put("settings/default_role", { json: { value: defaultRole } }).json());
      }
      if (defaultWorkflow) {
        promises.push(api.put("settings/default_workflow", { json: { value: defaultWorkflow } }).json());
      }
      await Promise.all(promises);

      setDefaultsMessage({ type: "success", text: "Preferences saved" });
      setTimeout(() => setDefaultsMessage(null), 3000);
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : "Failed to save preferences";
      setDefaultsMessage({ type: "error", text: message });
    } finally {
      setDefaultsSaving(false);
    }
  }, [defaultRole, defaultWorkflow]);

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

        {currentApiKeyMasked && (
          <div className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            Current: <span className="font-mono">{currentApiKeyMasked}</span>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <input
              type={showApiKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-..."
              className="w-full rounded-lg border border-input bg-background px-4 py-2.5 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <button
              type="button"
              onClick={() => setShowApiKey(!showApiKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <button
            onClick={handleSaveApiKey}
            disabled={!apiKey.trim() || apiKeySaving}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {apiKeySaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Save
          </button>
        </div>

        {apiKeyMessage && (
          <div
            className={cn(
              "mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm",
              apiKeyMessage.type === "success"
                ? "bg-success/10 text-success"
                : "bg-destructive/10 text-destructive"
            )}
          >
            {apiKeyMessage.type === "success" ? (
              <Check className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            {apiKeyMessage.text}
          </div>
        )}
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

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Default Role
            </label>
            <select
              value={defaultRole}
              onChange={(e) => setDefaultRole(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            >
              <option value="">None</option>
              {ROLE_GROUP_ORDER.map((group) => (
                <optgroup key={group} label={group}>
                  {groupedRoles[group]?.map((role) => (
                    <option key={role.code} value={role.code}>
                      {role.code.toUpperCase()} — {role.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Default Workflow
            </label>
            <select
              value={defaultWorkflow}
              onChange={(e) => setDefaultWorkflow(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            >
              <option value="">None</option>
              {Object.entries(WORKFLOWS).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleSaveDefaults}
            disabled={defaultsSaving}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {defaultsSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Save Preferences
          </button>

          {defaultsMessage && (
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm",
                defaultsMessage.type === "success"
                  ? "bg-success/10 text-success"
                  : "bg-destructive/10 text-destructive"
              )}
            >
              {defaultsMessage.type === "success" ? (
                <Check className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              {defaultsMessage.text}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
