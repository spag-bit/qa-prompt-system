"use client";

/**
 * Integrations hub — provider grid with live connection status.
 *
 * Lists saved connections (GET /api/integrations) grouped by provider and lets
 * the user add a new connection via the connection form modal.
 */

import { useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw, Settings2, Plug } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { PROVIDER_LIST, statusBadgeClass, type ProviderId } from "@/lib/integrations";
import type { IntegrationConfig } from "@/types/domain";
import { ConnectionForm } from "@/components/integrations/connection-form";

export default function IntegrationsPage() {
  const { data, isLoading, error, refetch } = useApi<{ data: IntegrationConfig[] }>("integrations");
  const [addProvider, setAddProvider] = useState<ProviderId | null>(null);

  const connections = data?.data ?? [];
  const byProvider = (id: string) => connections.filter((c) => c.provider === id);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Integrations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect external tools to enhance your QA workflow.
          </p>
        </div>
        <button
          onClick={refetch}
          className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Failed to load integrations: {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {PROVIDER_LIST.map((provider) => {
          const conns = byProvider(provider.id);
          const connected = conns.some((c) => c.status === "connected");
          return (
            <div key={provider.id} className="rounded-xl border border-border bg-card p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                    <Plug className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="text-base font-medium text-card-foreground">{provider.name}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{provider.description}</p>
                  </div>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                    statusBadgeClass(connected ? "connected" : conns.length ? "disconnected" : "disconnected")
                  )}
                >
                  {conns.length === 0 ? "not set up" : connected ? "connected" : "configured"}
                </span>
              </div>

              {/* Existing connections */}
              {conns.length > 0 && (
                <ul className="mt-4 space-y-1.5">
                  {conns.map((conn) => (
                    <li
                      key={conn.id}
                      className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5 text-sm"
                    >
                      <span className="font-medium text-foreground">{conn.name}</span>
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-xs font-medium",
                          statusBadgeClass(conn.status)
                        )}
                      >
                        {conn.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 flex items-center gap-2">
                <button
                  onClick={() => setAddProvider(provider.id)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <Plus className="h-4 w-4" />
                  Add connection
                </button>
                {conns.length > 0 && (
                  <Link
                    href={`/integrations/${provider.id}`}
                    className="flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <Settings2 className="h-4 w-4" />
                    Manage
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {addProvider && (
        <ConnectionForm
          provider={addProvider}
          onClose={() => setAddProvider(null)}
          onSaved={() => {
            setAddProvider(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}
