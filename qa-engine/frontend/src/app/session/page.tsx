"use client";

/**
 * New Session page — role + workflow selector → create session → redirect to chat.
 *
 * Creates a session via POST /api/sessions (auto-assembles system prompt)
 * and redirects to /session/[id] for the chat view.
 */

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ROLES, WORKFLOWS, getRolesGrouped, ROLE_GROUP_ORDER } from "@/lib/constants";
import { api, ApiRequestError } from "@/lib/api-client";
import {
  AI_PROVIDER_OPTIONS,
  isAiProvider,
  type AiProvider,
} from "@/lib/ai-providers";
import { cn } from "@/lib/utils";
import { Loader2, Play, Zap } from "lucide-react";

interface SessionResponse {
  data: {
    id: string;
    title: string;
    roleCode: string;
    workflowCode: string;
    aiProvider: AiProvider;
    aiModel: string;
  };
}

interface SettingsResponse {
  data: Array<{ key: string; value: string }>;
}

export default function NewSessionPage() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState("");
  const [selectedWorkflow, setSelectedWorkflow] = useState("");
  const [selectedAiProvider, setSelectedAiProvider] = useState<AiProvider>("anthropic");
  const [selectedAiModel, setSelectedAiModel] = useState("claude-sonnet-4-20250514");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const groupedRoles = getRolesGrouped();
  const roleInfo = selectedRole ? ROLES[selectedRole] : null;

  // Load default preferences from settings
  useEffect(() => {
    async function loadDefaults() {
      try {
        const response = await api.get("settings").json<SettingsResponse>();
        let configuredProvider = "anthropic";
        let configuredModel: string | undefined;
        for (const setting of response.data) {
          if (setting.key === "default_role" && setting.value) {
            setSelectedRole(setting.value);
          } else if (setting.key === "default_workflow" && setting.value) {
            setSelectedWorkflow(setting.value);
          } else if (setting.key === "default_ai_provider") {
            configuredProvider = setting.value;
          } else if (setting.key === "default_ai_model") {
            configuredModel = setting.value;
          }
        }
        if (isAiProvider(configuredProvider)) {
          setSelectedAiProvider(configuredProvider);
          setSelectedAiModel(
            configuredModel ??
              AI_PROVIDER_OPTIONS.find((provider) => provider.id === configuredProvider)?.defaultModel ??
              ""
          );
        }
      } catch {
        // Settings not yet created — that's fine
      }
    }
    loadDefaults();
  }, []);

  const handleStartSession = useCallback(async () => {
    if (!selectedRole || !selectedWorkflow || !selectedAiModel.trim()) return;

    setIsCreating(true);
    setError(null);

    try {
      const response = await api
        .post("sessions", {
          json: {
            roleCode: selectedRole,
            workflowCode: selectedWorkflow,
            aiProvider: selectedAiProvider,
            aiModel: selectedAiModel.trim(),
          },
        })
        .json<SessionResponse>();

      router.push(`/session/${response.data.id}`);
    } catch (err) {
      const message =
        err instanceof ApiRequestError ? err.message : "Failed to create session";
      setError(message);
      setIsCreating(false);
    }
  }, [selectedRole, selectedWorkflow, selectedAiProvider, selectedAiModel, router]);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-semibold text-foreground">New Session</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Select an AI provider, role, and workflow to start a QA session.
        </p>
      </div>

      {/* AI provider selector */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3">
          <label className="text-sm font-medium text-foreground">AI Provider</label>
          <select
            value={selectedAiProvider}
            onChange={(e) => {
              if (!isAiProvider(e.target.value)) return;
              setSelectedAiProvider(e.target.value);
              setSelectedAiModel(
                AI_PROVIDER_OPTIONS.find((provider) => provider.id === e.target.value)?.defaultModel ?? ""
              );
              setError(null);
            }}
            className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          >
            {AI_PROVIDER_OPTIONS.map((provider) => (
              <option key={provider.id} value={provider.id}>{provider.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-3">
          <label className="text-sm font-medium text-foreground">Model</label>
          <input
            value={selectedAiModel}
            onChange={(e) => setSelectedAiModel(e.target.value)}
            placeholder="Enter the provider's model ID"
            className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>
      </div>

      {/* Role selector */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground">Active Role</label>
        <select
          value={selectedRole}
          onChange={(e) => {
            setSelectedRole(e.target.value);
            setSelectedWorkflow("");
            setError(null);
          }}
          className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
        >
          <option value="">Select a role...</option>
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
        {roleInfo && (
          <p className="text-xs text-muted-foreground">
            Primary workflows: {roleInfo.primary.map((wf) => WORKFLOWS[wf]).join(", ")}
          </p>
        )}
      </div>

      {/* Workflow selector */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground">Active Workflow</label>
        <select
          value={selectedWorkflow}
          onChange={(e) => {
            setSelectedWorkflow(e.target.value);
            setError(null);
          }}
          className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
        >
          <option value="">Select a workflow...</option>
          {roleInfo && roleInfo.primary.length > 0 && (
            <optgroup label="Primary (recommended)">
              {roleInfo.primary.map((code) => (
                <option key={code} value={code}>
                  {WORKFLOWS[code]}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={roleInfo ? "All workflows" : "Workflows"}>
            {Object.entries(WORKFLOWS)
              .filter(([code]) => !roleInfo?.primary.includes(code))
              .map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
          </optgroup>
        </select>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Start session button */}
      <button
        onClick={handleStartSession}
        disabled={!selectedRole || !selectedWorkflow || !selectedAiModel.trim() || isCreating}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isCreating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Creating session...
          </>
        ) : (
          <>
            <Play className="h-4 w-4" />
            Start Session
          </>
        )}
      </button>

      {/* Preview of selected combination */}
      {selectedRole && selectedWorkflow && (
        <div className="rounded-xl border border-border bg-card p-6">
          <h3 className="text-sm font-medium text-foreground">Session Preview</h3>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Role</span>
              <span className="font-medium">
                {selectedRole.toUpperCase()} — {ROLES[selectedRole]?.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Workflow</span>
              <span className="font-medium">{WORKFLOWS[selectedWorkflow]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">AI model</span>
              <span className="font-medium">
                {AI_PROVIDER_OPTIONS.find((provider) => provider.id === selectedAiProvider)?.label} / {selectedAiModel}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Primary match</span>
              <span
                className={cn(
                  "flex items-center gap-1 font-medium",
                  roleInfo?.primary.includes(selectedWorkflow)
                    ? "text-success"
                    : "text-muted-foreground"
                )}
              >
                {roleInfo?.primary.includes(selectedWorkflow) ? (
                  <>
                    <Zap className="h-3 w-3" />
                    Yes
                  </>
                ) : (
                  "No (cross-role)"
                )}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
