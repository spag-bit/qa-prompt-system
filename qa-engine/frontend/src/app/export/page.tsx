"use client";

/**
 * Export center — select an artifact type, configure filters, preview the rows,
 * and download a professionally-formatted .xlsx. Also lists recent exports.
 */

import { useState } from "react";
import {
  Download,
  Loader2,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  FileText,
  GitBranch,
  ClipboardCheck,
  Boxes,
  Layers,
  MessagesSquare,
} from "lucide-react";
import { cn, formatBytes, formatRelativeTime } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { api, ApiRequestError } from "@/lib/api-client";
import { ROLES, WORKFLOWS } from "@/lib/constants";

const ARTIFACT_TYPES = [
  { id: "test_cases", label: "Test Cases", description: "P-tagged test cases parsed from sessions", icon: ClipboardCheck, implemented: true },
  { id: "sessions", label: "Session Transcripts", description: "Chat logs with role, timestamp, content", icon: MessagesSquare, implemented: true },
  { id: "modules", label: "Modules", description: "Personas, workflows, rules as structured data", icon: Boxes, implemented: true },
  { id: "traceability", label: "Traceability Matrix", description: "REQ → TC mapping with gap analysis", icon: GitBranch, implemented: true },
  { id: "reviews", label: "Review Scorecards", description: "7 dimensions, scores, findings", icon: FileText, implemented: true },
  { id: "full_report", label: "Full Report", description: "All artifact types in one workbook", icon: Layers, implemented: true },
] as const;

type ArtifactId = (typeof ARTIFACT_TYPES)[number]["id"];

interface PreviewData {
  columns: Array<{ header: string; key: string }>;
  rows: Array<Record<string, unknown>>;
  total: number;
}

interface ExportHistoryRow {
  id: string;
  artifactType: string;
  rowCount: number;
  fileName: string;
  fileSize: number | null;
  createdAt: string;
}

const PRIORITIES = ["P0", "P1", "P2", "P3"];

export default function ExportPage() {
  const [selected, setSelected] = useState<ArtifactId>("test_cases");
  const [role, setRole] = useState("");
  const [workflow, setWorkflow] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState<string[]>([]);

  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const history = useApi<{ data: ExportHistoryRow[] }>("export/history?limit=20");
  const meta = ARTIFACT_TYPES.find((a) => a.id === selected)!;

  const buildFilters = () => {
    const filters: Record<string, unknown> = {};
    if (selected !== "modules") {
      if (role) filters.role = role;
      if (workflow) filters.workflow = workflow;
    }
    if (selected === "test_cases" && priority.length) filters.priority = priority;
    if (selected === "modules" && category) filters.category = category;
    return filters;
  };

  const runPreview = async () => {
    setError(null);
    setPreviewing(true);
    setPreview(null);
    try {
      const res = await api
        .post("export/preview", { json: { artifactType: selected, filters: buildFilters() } })
        .json<{ data: PreviewData }>();
      setPreview(res.data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Preview failed");
    } finally {
      setPreviewing(false);
    }
  };

  const runExport = async () => {
    setError(null);
    setGenerating(true);
    try {
      const blob = await api
        .post("export", { json: { artifactType: selected, filters: buildFilters() } })
        .blob();
      const fileName = `qa-export-${selected}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      downloadBlob(blob, fileName);
      history.refetch();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Export failed");
    } finally {
      setGenerating(false);
    }
  };

  const togglePriority = (p: string) =>
    setPriority((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  const selectArtifact = (id: ArtifactId) => {
    setSelected(id);
    setPreview(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Export Center</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate Excel exports of QA artifacts with professional formatting.
        </p>
      </div>

      {/* Artifact type grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ARTIFACT_TYPES.map((type) => {
          const Icon = type.icon;
          const isSelected = selected === type.id;
          return (
            <button
              key={type.id}
              disabled={!type.implemented}
              onClick={() => selectArtifact(type.id)}
              className={cn(
                "rounded-xl border p-5 text-left transition-colors",
                isSelected
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border bg-card hover:border-primary/30",
                !type.implemented && "cursor-not-allowed opacity-50 hover:border-border"
              )}
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-card-foreground">
                    {type.label}
                    {!type.implemented && (
                      <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                        soon
                      </span>
                    )}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">{type.description}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Configure + actions */}
      <div className="rounded-xl border border-border bg-card p-6">
        <h2 className="text-sm font-semibold text-card-foreground">Configure: {meta.label}</h2>

        <div className="mt-4 flex flex-wrap gap-4">
          {selected !== "modules" && (
            <>
              <Select label="Role" value={role} onChange={setRole}>
                <option value="">All roles</option>
                {Object.entries(ROLES).map(([code, info]) => (
                  <option key={code} value={code}>
                    {code.toUpperCase()} — {info.name}
                  </option>
                ))}
              </Select>
              <Select label="Workflow" value={workflow} onChange={setWorkflow}>
                <option value="">All workflows</option>
                {Object.entries(WORKFLOWS).map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </Select>
            </>
          )}

          {selected === "modules" && (
            <Select label="Category" value={category} onChange={setCategory}>
              <option value="">All categories</option>
              {["persona", "workflow", "rule", "context", "response", "integration"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          )}

          {selected === "test_cases" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Priority</label>
              <div className="flex gap-1.5">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    onClick={() => togglePriority(p)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                      priority.includes(p)
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center gap-2">
          <button
            onClick={runPreview}
            disabled={previewing}
            className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
            Preview
          </button>
          <button
            onClick={runExport}
            disabled={generating}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Generate Excel
          </button>
        </div>

        {/* Preview table */}
        {preview && (
          <div className="mt-5">
            <p className="mb-2 text-xs text-muted-foreground">
              {preview.total} row{preview.total !== 1 ? "s" : ""} total
              {preview.total > preview.rows.length && ` — showing first ${preview.rows.length}`}
            </p>
            {preview.rows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
                No data matches the current filters.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      {preview.columns.map((col) => (
                        <th key={col.key} className="whitespace-nowrap px-3 py-2 font-medium text-foreground">
                          {col.header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row, i) => (
                      <tr key={i} className="border-t border-border">
                        {preview.columns.map((col) => (
                          <td key={col.key} className="max-w-xs truncate px-3 py-2 text-muted-foreground">
                            {String(row[col.key] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Export history */}
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-card-foreground">Recent Exports</h2>
          <button
            onClick={history.refetch}
            className="rounded-lg border border-border bg-background p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <RefreshCw className={cn("h-4 w-4", history.isLoading && "animate-spin")} />
          </button>
        </div>

        {(history.data?.data?.length ?? 0) === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No exports generated yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {history.data?.data?.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-2.5 text-sm"
              >
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium text-foreground">{row.fileName}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.rowCount} rows · {formatBytes(row.fileSize)}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">{formatRelativeTime(row.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
      >
        {children}
      </select>
    </div>
  );
}
