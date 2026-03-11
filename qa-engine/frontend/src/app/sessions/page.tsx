"use client";

/**
 * Session history page — sortable table with filters.
 *
 * Phase 1: Placeholder with empty state.
 * Phase 4: Full implementation with session list, filters, and search.
 */

import { MessageSquare } from "lucide-react";

export default function SessionHistoryPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Session History</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Browse and resume previous QA sessions.
        </p>
      </div>

      {/* Empty state */}
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <MessageSquare className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="mt-4 text-sm font-medium text-foreground">No sessions yet</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Start a new session to begin building your QA history.
        </p>
      </div>
    </div>
  );
}
