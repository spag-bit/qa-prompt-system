"use client";

/**
 * Module browser page — category tabs with card list.
 *
 * Phase 1: Placeholder showing module categories.
 * Phase 2: Full implementation with CRUD, CodeMirror editor, and versioning.
 */

import { FileText } from "lucide-react";

const CATEGORIES = [
  { id: "persona",     label: "Personas",     count: 11 },
  { id: "workflow",    label: "Workflows",    count: 11 },
  { id: "rule",        label: "Rules",        count: 6 },
  { id: "context",     label: "Context",      count: 3 },
  { id: "response",    label: "Response",     count: 1 },
  { id: "integration", label: "Integration",  count: 1 },
  { id: "scenario",    label: "Scenarios",    count: 0 },
];

export default function ModulesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Modules</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Browse and edit personas, workflows, rules, and other prompt modules.
        </p>
      </div>

      {/* Category cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {CATEGORIES.map((category) => (
          <div
            key={category.id}
            className="rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/30"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-card-foreground">
                  {category.label}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {category.count} module{category.count !== 1 ? "s" : ""}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Module editor with CodeMirror and live preview will be built in Phase 2.
      </p>
    </div>
  );
}
