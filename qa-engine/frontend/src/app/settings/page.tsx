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
  Loader2,
  Check,
  AlertCircle,
} from "lucide-react";
import {
  AI_PROVIDER_OPTIONS,
  isAiProvider,
  type AiProvider,
} from "@/lib/ai-providers";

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

  const [aiProvider, setAiProvider] = useState<AiProvider>("anthropic");
  const [aiModel, setAiModel] = useState("claude-sonnet-4-20250514");
  const [compatibleBaseUrl, setCompatibleBaseUrl] = useState("");
  const [aiSettingsSaving, setAiSettingsSaving] = useState(false);
  const [aiSettingsMessage, setAiSettingsMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [apiKeys, setApiKeys] = useState<Record<AiProvider, string>>({
    anthropic: "",
    openai: "",
    google: "",
    openai_compatible: "",
  });
  const [maskedApiKeys, setMaskedApiKeys] = useState<Partial<Record<AiProvider, string>>>({});
  const [savingKeyFor, setSavingKeyFor] = useState<AiProvider | null>(null);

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
          const providerForKey = AI_PROVIDER_OPTIONS.find(
            (provider) => provider.apiKeySetting === setting.key
          );
          if (providerForKey) {
            setMaskedApiKeys((current) => ({
              ...current,
              [providerForKey.id]: setting.value,
            }));
          } else if (setting.key === "default_ai_provider" && isAiProvider(setting.value)) {
            setAiProvider(setting.value);
          } else if (setting.key === "default_ai_model") {
            setAiModel(setting.value);
          } else if (setting.key === "openai_compatible_base_url") {
            setCompatibleBaseUrl(setting.value);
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

  const handleSaveAiSettings = useCallback(async () => {
    if (!aiModel.trim()) {
      setAiSettingsMessage({ type: "error", text: "Enter a model name." });
      return;
    }
    if (aiProvider === "openai_compatible" && !compatibleBaseUrl.trim()) {
      setAiSettingsMessage({ type: "error", text: "Enter the OpenAI-compatible base URL." });
      return;
    }

    setAiSettingsSaving(true);
    setAiSettingsMessage(null);
    try {
      await api.put("settings/default_ai_provider", { json: { value: aiProvider } }).json();
      await api.put("settings/default_ai_model", { json: { value: aiModel.trim() } }).json();
      if (aiProvider === "openai_compatible") {
        await api
          .put("settings/openai_compatible_base_url", {
            json: { value: compatibleBaseUrl.trim() },
          })
          .json();
      }
      setAiSettingsMessage({ type: "success", text: "Default AI provider settings saved" });
      setTimeout(() => setAiSettingsMessage(null), 3000);
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : "Failed to save AI settings";
      setAiSettingsMessage({ type: "error", text: message });
    } finally {
      setAiSettingsSaving(false);
    }
  }, [aiProvider, aiModel, compatibleBaseUrl]);

  const handleSaveApiKey = useCallback(async (provider: AiProvider) => {
    const value = apiKeys[provider].trim();
    if (!value) return;

    setSavingKeyFor(provider);
    setAiSettingsMessage(null);
    try {
      const providerOption = AI_PROVIDER_OPTIONS.find((option) => option.id === provider);
      if (!providerOption) {
        throw new Error(`Unknown AI provider '${provider}'.`);
      }
      const response = await api
        .put(`settings/${providerOption.apiKeySetting}`, { json: { value } })
        .json<{ data: Setting }>();
      setMaskedApiKeys((current) => ({ ...current, [provider]: response.data.value }));
      setApiKeys((current) => ({ ...current, [provider]: "" }));
      setAiSettingsMessage({ type: "success", text: `${providerOption.label} key saved and encrypted` });
      setTimeout(() => setAiSettingsMessage(null), 3000);
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : "Failed to save API key";
      setAiSettingsMessage({ type: "error", text: message });
    } finally {
      setSavingKeyFor(null);
    }
  }, [apiKeys]);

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

      {/* AI provider settings */}
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <Key className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-base font-medium text-card-foreground">AI Provider</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a default provider and model. Sessions can override this when they are created.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">Default provider</label>
            <select
              value={aiProvider}
              onChange={(e) => {
                if (!isAiProvider(e.target.value)) return;
                setAiProvider(e.target.value);
                setAiModel(AI_PROVIDER_OPTIONS.find((provider) => provider.id === e.target.value)?.defaultModel ?? "");
              }}
              className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            >
              {AI_PROVIDER_OPTIONS.map((provider) => (
                <option key={provider.id} value={provider.id}>{provider.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">Default model</label>
            <input
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              placeholder="Enter the provider's model ID"
              className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
        </div>

        {aiProvider === "openai_compatible" && (
          <div className="mt-4">
            <label className="mb-1.5 block text-sm font-medium text-foreground">OpenAI-compatible base URL</label>
            <input
              value={compatibleBaseUrl}
              onChange={(e) => setCompatibleBaseUrl(e.target.value)}
              placeholder="http://host.docker.internal:11434/v1"
              className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Use the provider's API base URL. For Ollama running on the host while the app uses Docker, use the host.docker.internal address shown.
            </p>
          </div>
        )}

        <button
          onClick={handleSaveAiSettings}
          disabled={aiSettingsSaving}
          className="mt-4 flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {aiSettingsSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save provider settings
        </button>

        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-medium text-card-foreground">Provider API keys</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Keys are encrypted at rest. Leave a key blank to keep the saved value.
          </p>
          <div className="mt-4 space-y-4">
            {AI_PROVIDER_OPTIONS.map((provider) => (
              <div key={provider.id} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
                <label className="text-sm font-medium text-foreground">{provider.keyLabel}</label>
                <div>
                  {maskedApiKeys[provider.id] && (
                    <p className="mb-1 text-xs text-muted-foreground">
                      Saved: <span className="font-mono">{maskedApiKeys[provider.id]}</span>
                    </p>
                  )}
                  <input
                    type="password"
                    value={apiKeys[provider.id]}
                    onChange={(e) => setApiKeys((current) => ({ ...current, [provider.id]: e.target.value }))}
                    placeholder={maskedApiKeys[provider.id] ? "Leave blank to keep saved key" : "Enter API key"}
                    className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                  />
                </div>
                <button
                  onClick={() => handleSaveApiKey(provider.id)}
                  disabled={!apiKeys[provider.id].trim() || savingKeyFor === provider.id}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingKeyFor === provider.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save key
                </button>
              </div>
            ))}
          </div>
        </div>

        {aiSettingsMessage && (
          <div
            className={cn(
              "mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm",
              aiSettingsMessage.type === "success"
                ? "bg-success/10 text-success"
                : "bg-destructive/10 text-destructive"
            )}
          >
            {aiSettingsMessage.type === "success" ? (
              <Check className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            {aiSettingsMessage.text}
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
