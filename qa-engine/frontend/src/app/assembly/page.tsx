"use client";

/**
 * Assembly preview page — select role + workflow → view assembled prompt.
 *
 * Calls POST /api/assembly/preview to assemble the full system prompt.
 * Shows rendered output with collapsible sections, token count, copy, and download.
 */

import { useState, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import {
  Layers,
  Copy,
  Download,
  Check,
  Loader2,
  ChevronDown,
  ChevronRight,
  Hash,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLES, WORKFLOWS, getRolesGrouped, ROLE_GROUP_ORDER } from "@/lib/constants";
import { api, ApiRequestError } from "@/lib/api-client";

interface AssemblyResult {
  content: string;
  tokenEstimate: number;
  hash: string;
  roleCode: string;
  workflowCode: string;
  assembledAt: string;
}

interface AssemblyResponse {
  data: AssemblyResult;
}

export default function AssemblyPage() {
  const [selectedRole, setSelectedRole] = useState("");
  const [selectedWorkflow, setSelectedWorkflow] = useState("");
  const [result, setResult] = useState<AssemblyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<"rendered" | "raw">("rendered");

  const groupedRoles = getRolesGrouped();
  const roleInfo = selectedRole ? ROLES[selectedRole] : null;

  const handleAssemble = useCallback(async () => {
    if (!selectedRole || !selectedWorkflow) return;

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await api
        .post("assembly/preview", {
          json: { roleCode: selectedRole, workflowCode: selectedWorkflow },
        })
        .json<AssemblyResponse>();

      setResult(response.data);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError("Failed to assemble prompt");
      }
    } finally {
      setIsLoading(false);
    }
  }, [selectedRole, selectedWorkflow]);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [result]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    const blob = new Blob([result.content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `prompt-${result.roleCode}-${result.workflowCode}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [result]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Assembly Preview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Preview the fully assembled system prompt for any role + workflow combination.
        </p>
      </div>

      {/* Selector row */}
      <div className="flex gap-4">
        <div className="flex-1">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Role</label>
          <select
            value={selectedRole}
            onChange={(e) => {
              setSelectedRole(e.target.value);
              setResult(null);
            }}
            className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          >
            <option value="">Select role...</option>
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
            <p className="mt-1 text-xs text-muted-foreground">
              Primary: {roleInfo.primary.map((wf) => WORKFLOWS[wf]).join(", ")}
            </p>
          )}
        </div>

        <div className="flex-1">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Workflow</label>
          <select
            value={selectedWorkflow}
            onChange={(e) => {
              setSelectedWorkflow(e.target.value);
              setResult(null);
            }}
            className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          >
            <option value="">Select workflow...</option>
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

        <div className="flex items-end">
          <button
            onClick={handleAssemble}
            disabled={!selectedRole || !selectedWorkflow || isLoading}
            className="flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Layers className="h-4 w-4" />
            )}
            Assemble
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="space-y-4">
          {/* Stats bar */}
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-4 py-2.5">
            <div className="flex items-center gap-6 text-sm">
              <span className="text-muted-foreground">
                Role: <strong className="text-foreground">{result.roleCode.toUpperCase()}</strong>
              </span>
              <span className="text-muted-foreground">
                Workflow: <strong className="text-foreground">{result.workflowCode}</strong>
              </span>
              <span className="text-muted-foreground">
                ~<strong className="text-foreground">{result.tokenEstimate.toLocaleString()}</strong> tokens
              </span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Hash className="h-3 w-3" />
                {result.hash.slice(0, 12)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* View mode */}
              <div className="flex items-center gap-1 rounded-lg bg-background p-1">
                <button
                  onClick={() => setViewMode("rendered")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs transition-colors",
                    viewMode === "rendered"
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Rendered
                </button>
                <button
                  onClick={() => setViewMode("raw")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs transition-colors",
                    viewMode === "raw"
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Raw
                </button>
              </div>

              {/* Copy */}
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>

              {/* Download */}
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-border bg-card p-6">
            {viewMode === "rendered" ? (
              <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
                <ReactMarkdown>{result.content}</ReactMarkdown>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap font-mono text-xs text-card-foreground">
                {result.content}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!result && !isLoading && !error && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
          <Layers className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            Select a role and workflow, then click Assemble to preview.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            11 roles × 11 workflows = 121 possible prompt combinations.
          </p>
        </div>
      )}
    </div>
  );
}
