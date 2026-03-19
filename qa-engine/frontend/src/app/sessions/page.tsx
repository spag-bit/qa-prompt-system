"use client";

/**
 * Session history page — sortable table with filters.
 *
 * Fetches sessions from GET /api/sessions with role/workflow/status filters.
 * Each row links to the chat view at /session/[id].
 */

import { useState } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Search,
  RefreshCw,
  Trash2,
  Clock,
  Filter,
  Plus,
} from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { api, ApiRequestError } from "@/lib/api-client";
import { ROLES, WORKFLOWS } from "@/lib/constants";
import type { Session } from "@/types/domain";

interface SessionsResponse {
  data: Session[];
  total: number;
  hasMore: boolean;
}

export default function SessionHistoryPage() {
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const queryParams = new URLSearchParams();
  if (roleFilter) queryParams.set("role", roleFilter);
  if (statusFilter) queryParams.set("status", statusFilter);
  if (searchQuery) queryParams.set("search", searchQuery);
  queryParams.set("limit", "50");

  const { data, error, isLoading, refetch } = useApi<SessionsResponse>(
    `sessions?${queryParams.toString()}`,
    [roleFilter, statusFilter, searchQuery]
  );

  const sessions = data?.data ?? [];
  const total = data?.total ?? 0;

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!confirm("Delete this session and all its messages?")) return;

    try {
      await api.delete(`sessions/${id}`).json();
      refetch();
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : "Failed to delete session";
      alert(message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Session History</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse and resume previous QA sessions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
              showFilters
                ? "border-primary bg-primary/5 text-primary"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            <Filter className="h-4 w-4" />
            Filters
          </button>
          <button
            onClick={refetch}
            className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          </button>
          <Link
            href="/session"
            className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            New
          </Link>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search sessions by title..."
          className="w-full rounded-lg border border-input bg-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
        />
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="flex gap-4 rounded-lg border border-border bg-muted/30 p-4">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Role</label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
            >
              <option value="">All roles</option>
              {Object.entries(ROLES).map(([code, info]) => (
                <option key={code} value={code}>
                  {code.toUpperCase()} — {info.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-ring focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
      )}

      {/* Results count */}
      <p className="text-xs text-muted-foreground">
        {isLoading ? "Loading..." : `${total} session${total !== 1 ? "s" : ""} found`}
      </p>

      {/* Error state */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Failed to load sessions: {error}
        </div>
      )}

      {/* Session list */}
      {!isLoading && sessions.length > 0 && (
        <div className="space-y-2">
          {sessions.map((session) => (
            <Link
              key={session.id}
              href={`/session/${session.id}`}
              className="group flex items-center justify-between rounded-xl border border-border bg-card px-5 py-4 transition-colors hover:border-primary/30"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                  <MessageSquare className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-card-foreground group-hover:text-primary">
                    {session.title}
                  </h3>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                      {session.roleCode.toUpperCase()}
                    </span>
                    <span>{WORKFLOWS[session.workflowCode] ?? session.workflowCode}</span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {session.messageCount}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-medium",
                      session.status === "active"
                        ? "bg-success/10 text-success"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {session.status}
                  </span>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatRelativeTime(session.createdAt)}
                  </p>
                </div>
                <button
                  onClick={(e) => handleDelete(session.id, e)}
                  className="rounded-lg p-2 text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                  title="Delete session"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && sessions.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <MessageSquare className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="mt-4 text-sm font-medium text-foreground">No sessions yet</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {searchQuery || roleFilter || statusFilter
              ? "Try different filters or search terms."
              : "Start a new session to begin building your QA history."}
          </p>
          {!searchQuery && !roleFilter && !statusFilter && (
            <Link
              href="/session"
              className="mt-4 flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              New Session
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
