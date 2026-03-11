"use client";

/**
 * Module editor page — CodeMirror + live markdown preview.
 *
 * Phase 1: Placeholder.
 * Phase 2: Full implementation with CodeMirror, preview, versioning.
 */

import { useParams } from "next/navigation";

export default function ModuleEditorPage() {
  const params = useParams();
  const category = params.category as string;
  const slug = params.slug as string;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Module Editor</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {category} / {slug}
        </p>
      </div>

      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
        <p className="text-sm text-muted-foreground">
          CodeMirror editor with live markdown preview will be built in Phase 2.
        </p>
      </div>
    </div>
  );
}
