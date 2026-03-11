"use client";

/**
 * Dashboard page — overview of system status.
 *
 * Phase 1: Placeholder with stats cards.
 * Phase 5: Full implementation with role×workflow grid and recent sessions.
 */

import { LayoutDashboard, MessageSquare, FileText, Layers } from "lucide-react";

/** Stats card component. */
function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-card-foreground">
            {value}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
          <Icon className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          QA Context Engine overview and quick actions
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Sessions" value={0} icon={MessageSquare} />
        <StatCard label="Active Modules" value={0} icon={FileText} />
        <StatCard label="Cached Prompts" value={0} icon={Layers} />
        <StatCard label="Roles Available" value={11} icon={LayoutDashboard} />
      </div>

      {/* Placeholder for role×workflow grid and recent sessions */}
      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Role × Workflow grid and recent sessions will be built in Phase 5.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Start a new session from the sidebar to begin.
        </p>
      </div>
    </div>
  );
}
