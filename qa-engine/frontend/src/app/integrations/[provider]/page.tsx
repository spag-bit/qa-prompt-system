"use client";

/**
 * Integration provider detail page.
 *
 * Lists the saved connections for a provider and lets the user test, sync,
 * edit, or delete each one, run provider capabilities, and review the sync log.
 */

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Play,
  RotateCw,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Plug,
} from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { api, ApiRequestError } from "@/lib/api-client";
import {
  PROVIDERS,
  statusBadgeClass,
  type ProviderId,
  type ProviderAction,
} from "@/lib/integrations";
import type {
  IntegrationConfig,
  SyncLogEntry,
  TestConnectionResult,
  SyncResult,
} from "@/types/domain";
import { ConnectionForm } from "@/components/integrations/connection-form";

const VALID_PROVIDERS: ProviderId[] = ["jira", "jenkins", "gitlab", "github"];

function isProviderId(value: string): value is ProviderId {
  return (VALID_PROVIDERS as string[]).includes(value);
}

export default function ProviderDetailPage() {
  const params = useParams();
  const raw = params.provider as string;

  if (!isProviderId(raw)) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
        Unknown provider &ldquo;{raw}&rdquo;.
      </div>
    );
  }

  return <ProviderDetail provider={raw} />;
}

function ProviderDetail({ provider }: { provider: ProviderId }) {
  const meta = PROVIDERS[provider];
  const { data, isLoading, error, refetch } = useApi<{ data: IntegrationConfig[] }>(
    `integrations?provider=${provider}`,
    [provider]
  );
  const connections = data?.data ?? [];

  const [editing, setEditing] = useState<IntegrationConfig | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ id: string; ok: boolean; message: string } | null>(
    null
  );

  const runTest = async (conn: IntegrationConfig) => {
    setBusyId(conn.id);
    setFeedback(null);
    try {
      const res = await api
        .post(`integrations/${conn.id}/test`)
        .json<{ data: TestConnectionResult }>();
      setFeedback({ id: conn.id, ok: res.data.ok, message: res.data.message });
    } catch (err) {
      setFeedback({
        id: conn.id,
        ok: false,
        message: err instanceof ApiRequestError ? err.message : "Test failed",
      });
    } finally {
      setBusyId(null);
      refetch();
    }
  };

  const runSync = async (conn: IntegrationConfig) => {
    setBusyId(conn.id);
    setFeedback(null);
    try {
      const res = await api.post(`integrations/${conn.id}/sync`).json<{ data: SyncResult }>();
      setFeedback({ id: conn.id, ok: true, message: res.data.summary });
    } catch (err) {
      setFeedback({
        id: conn.id,
        ok: false,
        message: err instanceof ApiRequestError ? err.message : "Sync failed",
      });
    } finally {
      setBusyId(null);
      refetch();
    }
  };

  const remove = async (conn: IntegrationConfig) => {
    if (!confirm(`Delete connection "${conn.name}"?`)) return;
    setBusyId(conn.id);
    try {
      await api.delete(`integrations/${conn.id}`).json();
      refetch();
    } catch (err) {
      alert(err instanceof ApiRequestError ? err.message : "Failed to delete");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/integrations"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Integrations
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">{meta.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{meta.description}</p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Failed to load connections: {error}
        </div>
      )}

      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading connections…
        </div>
      )}

      {!isLoading && connections.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Plug className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="mt-4 text-sm font-medium text-foreground">No {meta.name} connections</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Add one from the Integrations hub to get started.
          </p>
          <Link
            href="/integrations"
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Back to hub
          </Link>
        </div>
      )}

      {connections.map((conn) => (
        <div key={conn.id} className="space-y-4 rounded-xl border border-border bg-card p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-medium text-card-foreground">{conn.name}</h3>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-xs font-medium",
                    statusBadgeClass(conn.status)
                  )}
                >
                  {conn.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{conn.baseUrl}</p>
              {conn.lastSyncedAt && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Last synced {formatRelativeTime(conn.lastSyncedAt)}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <IconButton
                title="Test connection"
                busy={busyId === conn.id}
                onClick={() => runTest(conn)}
              >
                <CheckCircle2 className="h-4 w-4" />
              </IconButton>
              <IconButton title="Sync" busy={busyId === conn.id} onClick={() => runSync(conn)}>
                <RotateCw className="h-4 w-4" />
              </IconButton>
              <IconButton title="Edit" onClick={() => setEditing(conn)}>
                <Pencil className="h-4 w-4" />
              </IconButton>
              <IconButton title="Delete" onClick={() => remove(conn)} danger>
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </div>
          </div>

          {feedback?.id === conn.id && (
            <div
              className={cn(
                "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
                feedback.ok
                  ? "border-success/30 bg-success/5 text-success"
                  : "border-destructive/30 bg-destructive/5 text-destructive"
              )}
            >
              {feedback.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <ActionRunner connection={conn} actions={meta.actions} />
          <SyncLog connectionId={conn.id} />
        </div>
      ))}

      {editing && (
        <ConnectionForm
          provider={provider}
          existing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}

/** Run a named provider capability with dynamic params. */
function ActionRunner({
  connection,
  actions,
}: {
  connection: IntegrationConfig;
  actions: ProviderAction[];
}) {
  const [actionName, setActionName] = useState(actions[0]?.action ?? "");
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = actions.find((a) => a.action === actionName);

  const run = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const body: Record<string, unknown> = {};
      for (const param of selected?.params ?? []) {
        const value = paramValues[param.key]?.trim();
        if (value) body[param.key] = value;
      }
      const res = await api
        .post(`integrations/${connection.id}/actions/${actionName}`, { json: body })
        .json<{ data: unknown }>();
      setResult(JSON.stringify(res.data, null, 2));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Action failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Action</label>
          <select
            value={actionName}
            onChange={(e) => {
              setActionName(e.target.value);
              setParamValues({});
              setResult(null);
              setError(null);
            }}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
          >
            {actions.map((a) => (
              <option key={a.action} value={a.action}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        {selected?.params?.map((param) => (
          <div key={param.key}>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              {param.label}
              {param.required && <span className="ml-0.5 text-destructive">*</span>}
            </label>
            <input
              value={paramValues[param.key] ?? ""}
              onChange={(e) =>
                setParamValues((prev) => ({ ...prev, [param.key]: e.target.value }))
              }
              placeholder={param.placeholder}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
            />
          </div>
        ))}

        <button
          onClick={run}
          disabled={running}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Run
        </button>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}
      {result && (
        <pre className="mt-3 max-h-72 overflow-auto rounded-lg border border-border bg-background p-3 text-xs text-foreground">
          {result}
        </pre>
      )}
    </div>
  );
}

/** Recent sync-log entries for a connection. */
function SyncLog({ connectionId }: { connectionId: string }) {
  const { data } = useApi<{ data: SyncLogEntry[] }>(
    `integrations/${connectionId}/sync-log?limit=10`,
    [connectionId]
  );
  const entries = data?.data ?? [];
  if (entries.length === 0) return null;

  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Recent activity
      </h4>
      <ul className="space-y-1">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center justify-between rounded-md bg-muted/30 px-3 py-1.5 text-xs"
          >
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  entry.status === "success" ? "bg-success" : "bg-destructive"
                )}
              />
              <span className="font-medium text-foreground">{entry.action}</span>
            </span>
            <span className="text-muted-foreground">{formatRelativeTime(entry.createdAt)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function IconButton({
  children,
  title,
  onClick,
  busy,
  danger,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  busy?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={busy}
      className={cn(
        "rounded-lg border border-border bg-background p-2 text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50",
        danger ? "hover:text-destructive" : "hover:text-foreground"
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
    </button>
  );
}
