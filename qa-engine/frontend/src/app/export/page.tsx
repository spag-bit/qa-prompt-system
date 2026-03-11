"use client";

/**
 * Export center page — select artifact type, configure filters, generate Excel.
 *
 * Phase 1: Placeholder with artifact type cards.
 * Phase 7: Full implementation with ExcelJS export and filter panel.
 */

import { Download } from "lucide-react";

const ARTIFACT_TYPES = [
  { id: "test_cases",    label: "Test Cases",         description: "TC-ID, priority, technique, linked REQ, steps" },
  { id: "traceability",  label: "Traceability Matrix", description: "REQ-ID to TC-ID mapping with gap analysis" },
  { id: "sessions",      label: "Session Transcripts", description: "Chat logs with role, timestamp, content" },
  { id: "reviews",       label: "Review Scorecards",   description: "7 dimensions, scores, findings, improvement plan" },
  { id: "modules",       label: "Modules",             description: "All personas, workflows, rules as structured data" },
  { id: "full_report",   label: "Full Report",          description: "All artifact types combined in one workbook" },
];

export default function ExportPage() {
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
        {ARTIFACT_TYPES.map((type) => (
          <div
            key={type.id}
            className="rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/30"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                <Download className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-card-foreground">
                  {type.label}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {type.description}
                </p>
              </div>
            </div>
            <button
              disabled
              className="mt-4 w-full rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              Generate
            </button>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Excel export with filters and preview will be available in Phase 7.
      </p>
    </div>
  );
}
