"use client";

/**
 * Module editor page — split pane with textarea editor + markdown preview.
 *
 * Left: editable textarea with module content.
 * Right: rendered markdown preview (react-markdown).
 * Bottom: version history panel.
 *
 * On save, calls PUT /api/modules/:id → creates a new version.
 */

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { Save, ArrowLeft, Eye, Code, History, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { api, ApiRequestError } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/utils";
import type { Module, ModuleVersion } from "@/types/domain";

type ViewMode = "split" | "editor" | "preview";

interface ModuleResponse {
  data: Module;
}

interface ModulesListResponse {
  data: Module[];
  total: number;
  hasMore: boolean;
}

interface VersionsResponse {
  data: ModuleVersion[];
}

export default function ModuleEditorPage() {
  const params = useParams();
  const router = useRouter();
  const category = params.category as string;
  const slug = params.slug as string;

  const [content, setContent] = useState("");
  const [changeSummary, setChangeSummary] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [moduleId, setModuleId] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [originalContent, setOriginalContent] = useState("");

  // Fetch module by category + slug (use list endpoint with filters)
  const { data: listData, error: listError, isLoading } = useApi<ModulesListResponse>(
    `modules?category=${category}&search=${slug}&limit=50`,
    [category, slug]
  );

  // Find exact match from list
  const moduleData = listData?.data?.find(
    (m) => m.category === category && m.slug === slug
  );

  // Load module content once found
  useEffect(() => {
    if (moduleData) {
      setContent(moduleData.content);
      setOriginalContent(moduleData.content);
      setModuleId(moduleData.id);
      setHasChanges(false);
    }
  }, [moduleData]);

  // Track changes
  useEffect(() => {
    setHasChanges(content !== originalContent);
  }, [content, originalContent]);

  // Version history
  const {
    data: versionsData,
    isLoading: versionsLoading,
    refetch: refetchVersions,
  } = useApi<VersionsResponse>(
    moduleId ? `modules/${moduleId}/versions` : "",
    [moduleId],
    !!moduleId && showVersions
  );

  const versions = versionsData?.data ?? [];

  // Save handler
  const handleSave = useCallback(async () => {
    if (!moduleId || !hasChanges) return;

    setIsSaving(true);
    setSaveMessage(null);

    try {
      await api
        .put(`modules/${moduleId}`, {
          json: {
            content,
            changeSummary: changeSummary || undefined,
          },
        })
        .json();

      setOriginalContent(content);
      setHasChanges(false);
      setChangeSummary("");
      setSaveMessage("Saved successfully");

      if (showVersions) {
        refetchVersions();
      }

      setTimeout(() => setSaveMessage(null), 3000);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setSaveMessage(`Error: ${err.message}`);
      } else {
        setSaveMessage("Error: Failed to save");
      }
    } finally {
      setIsSaving(false);
    }
  }, [moduleId, content, changeSummary, hasChanges, showVersions, refetchVersions]);

  // Keyboard shortcut: Ctrl+S to save
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleSave]);

  // Restore version handler
  const handleRestoreVersion = (versionContent: string) => {
    setContent(versionContent);
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (listError || !moduleData) {
    return (
      <div className="space-y-4">
        <Link
          href="/modules"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Modules
        </Link>
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {listError ?? `Module "${category}/${slug}" not found.`}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/modules"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              {moduleData.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              {category} / {slug} — v{moduleData.version}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* View mode toggles */}
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            <button
              onClick={() => setViewMode("editor")}
              className={cn(
                "rounded-md p-1.5 transition-colors",
                viewMode === "editor"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
              title="Editor only"
            >
              <Code className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("split")}
              className={cn(
                "rounded-md p-1.5 transition-colors",
                viewMode === "split"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
              title="Split view"
            >
              <div className="flex h-4 w-4 items-center justify-center">
                <div className="flex h-3 w-3 gap-0.5">
                  <div className="w-1.5 rounded-sm bg-current" />
                  <div className="w-1.5 rounded-sm bg-current opacity-50" />
                </div>
              </div>
            </button>
            <button
              onClick={() => setViewMode("preview")}
              className={cn(
                "rounded-md p-1.5 transition-colors",
                viewMode === "preview"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
              title="Preview only"
            >
              <Eye className="h-4 w-4" />
            </button>
          </div>

          {/* Version history toggle */}
          <button
            onClick={() => setShowVersions(!showVersions)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-sm transition-colors",
              showVersions
                ? "border-primary bg-primary/5 text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            <History className="h-4 w-4" />
          </button>

          {/* Save button */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="Change summary (optional)"
              className="w-48 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
            />
            <button
              onClick={handleSave}
              disabled={!hasChanges || isSaving}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium transition-colors",
                hasChanges
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              )}
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Save message */}
      {saveMessage && (
        <div
          className={cn(
            "rounded-lg px-4 py-2 text-sm",
            saveMessage.startsWith("Error")
              ? "border border-destructive/30 bg-destructive/5 text-destructive"
              : "border border-success/30 bg-success/5 text-success"
          )}
        >
          {saveMessage}
        </div>
      )}

      {/* Editor + Preview split */}
      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* Editor pane */}
        {(viewMode === "editor" || viewMode === "split") && (
          <div className={cn("flex flex-col", viewMode === "split" ? "w-1/2" : "w-full")}>
            <div className="mb-1 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-muted-foreground">Markdown Editor</span>
              <span className="text-xs text-muted-foreground">
                {content.length.toLocaleString()} chars
              </span>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="flex-1 resize-none rounded-xl border border-border bg-card p-4 font-mono text-sm text-card-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              spellCheck={false}
            />
          </div>
        )}

        {/* Preview pane */}
        {(viewMode === "preview" || viewMode === "split") && (
          <div className={cn("flex flex-col", viewMode === "split" ? "w-1/2" : "w-full")}>
            <div className="mb-1 px-1">
              <span className="text-xs font-medium text-muted-foreground">Preview</span>
            </div>
            <div className="flex-1 overflow-y-auto rounded-xl border border-border bg-card p-6">
              <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
                <ReactMarkdown>{content}</ReactMarkdown>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Version history panel */}
      {showVersions && (
        <div className="border-t border-border pt-4">
          <h3 className="mb-3 text-sm font-medium text-foreground">Version History</h3>
          {versionsLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading versions...
            </div>
          ) : versions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No version history available.</p>
          ) : (
            <div className="max-h-40 space-y-2 overflow-y-auto">
              {versions.map((version) => (
                <div
                  key={version.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-2"
                >
                  <div className="flex items-center gap-3">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      v{version.version}
                    </span>
                    <span className="text-sm text-foreground">
                      {version.changeSummary ?? "No description"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(version.createdAt)}
                    </span>
                    <button
                      onClick={() => handleRestoreVersion(version.content)}
                      className="text-xs text-primary hover:underline"
                    >
                      Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
