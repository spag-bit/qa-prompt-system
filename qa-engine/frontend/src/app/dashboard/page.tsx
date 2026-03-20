"use client";

/**
 * Dashboard page — system overview with real stats, role×workflow grid, and recent sessions.
 */

import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  MessageSquare,
  FileText,
  Layers,
  Mail,
  ArrowRight,
  Plus,
} from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { ROLES, WORKFLOWS, ROLE_GROUP_ORDER } from "@/lib/constants";

interface DashboardStats {
  data: {
    counts: {
      sessions: number;
      activeModules: number;
      cachedPrompts: number;
      totalMessages: number;
    };
    recentSessions: Array<{
      id: string;
      title: string;
      roleCode: string;
      workflowCode: string;
      status: string;
      messageCount: number;
      createdAt: string;
    }>;
    roleDistribution: Record<string, number>;
  };
}

/** Stats card component. */
function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-card-foreground">{value}</p>
        </div>
        <div
          className="flex h-10 w-10 items-center justify-center rounded-lg"
          style={{ backgroundColor: accent ?? "var(--muted)" }}
        >
          <Icon className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>
    </div>
  );
}

/** Relative time display. */
function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const router = useRouter();
  const { data, isLoading } = useApi<DashboardStats>("dashboard/stats");

  const counts = data?.data.counts;
  const recentSessions = data?.data.recentSessions ?? [];
  const roleDistribution = data?.data.roleDistribution ?? {};

  const workflowCodes = Object.keys(WORKFLOWS);

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            QA Context Engine overview and quick actions
          </p>
        </div>
        <button
          onClick={() => router.push("/session")}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          New Session
        </button>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Sessions"
          value={isLoading ? "—" : counts?.sessions ?? 0}
          icon={MessageSquare}
        />
        <StatCard
          label="Active Modules"
          value={isLoading ? "—" : counts?.activeModules ?? 0}
          icon={FileText}
        />
        <StatCard
          label="Cached Prompts"
          value={isLoading ? "—" : counts?.cachedPrompts ?? 0}
          icon={Layers}
        />
        <StatCard
          label="Total Messages"
          value={isLoading ? "—" : counts?.totalMessages ?? 0}
          icon={Mail}
        />
      </div>

      {/* Role × Workflow grid */}
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-sm font-semibold text-foreground">
            Role × Workflow Coverage
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Green cells indicate primary role-workflow pairings. Click any cell to start a
            session.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium text-muted-foreground">
                  Role
                </th>
                {workflowCodes.map((wf) => (
                  <th
                    key={wf}
                    className="px-2 py-2 text-center font-medium text-muted-foreground"
                    title={WORKFLOWS[wf]}
                  >
                    {wf.replace(/^wf\d+_/, "").toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLE_GROUP_ORDER.map((group) => {
                const rolesInGroup = Object.entries(ROLES).filter(
                  ([, info]) => info.group === group
                );
                return rolesInGroup.map(([roleCode, roleInfo], idx) => (
                  <tr
                    key={roleCode}
                    className="border-b border-border/50 last:border-0"
                  >
                    <td className="sticky left-0 z-10 bg-card px-3 py-1.5 font-medium text-foreground whitespace-nowrap">
                      {idx === 0 && (
                        <span className="mr-1.5 inline-block rounded bg-muted px-1 py-0.5 text-[10px] font-normal text-muted-foreground">
                          {group}
                        </span>
                      )}
                      <span title={roleInfo.name}>{roleCode.toUpperCase()}</span>
                    </td>
                    {workflowCodes.map((wf) => {
                      const isPrimary = roleInfo.primary.includes(wf);
                      return (
                        <td key={wf} className="px-2 py-1.5 text-center">
                          <button
                            onClick={() =>
                              router.push(
                                `/session?role=${roleCode}&workflow=${wf}`
                              )
                            }
                            className={`inline-block h-5 w-5 rounded transition-colors ${
                              isPrimary
                                ? "bg-success/20 hover:bg-success/40 border border-success/30"
                                : "bg-muted/50 hover:bg-muted border border-transparent"
                            }`}
                            title={`${roleInfo.name} × ${WORKFLOWS[wf]}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Two columns: Recent sessions + Role distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent sessions */}
        <div className="rounded-xl border border-border bg-card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-sm font-semibold text-foreground">Recent Sessions</h2>
            <button
              onClick={() => router.push("/sessions")}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="divide-y divide-border/50">
            {recentSessions.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                No sessions yet. Start your first session to see it here.
              </div>
            ) : (
              recentSessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => router.push(`/session/${s.id}`)}
                  className="flex w-full items-center gap-4 px-6 py-3 text-left transition-colors hover:bg-muted/30"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {s.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {ROLES[s.roleCode]?.name ?? s.roleCode} &middot;{" "}
                      {WORKFLOWS[s.workflowCode] ?? s.workflowCode}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">
                      {s.messageCount} msgs
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground/60">
                      {timeAgo(s.createdAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Role distribution */}
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border px-6 py-4">
            <h2 className="text-sm font-semibold text-foreground">
              Sessions by Role
            </h2>
          </div>
          <div className="space-y-2 px-6 py-4">
            {Object.entries(ROLES).map(([code, info]) => {
              const count = roleDistribution[code] ?? 0;
              const maxCount = Math.max(
                ...Object.values(roleDistribution).map(Number),
                1
              );
              const width = Math.max((count / maxCount) * 100, 2);

              return (
                <div key={code} className="flex items-center gap-3">
                  <span className="w-10 text-xs font-medium text-foreground">
                    {code.toUpperCase()}
                  </span>
                  <div className="flex-1">
                    <div className="h-4 w-full rounded-full bg-muted/50">
                      <div
                        className="h-4 rounded-full bg-primary/30 transition-all"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                  <span className="w-6 text-right text-xs text-muted-foreground">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
