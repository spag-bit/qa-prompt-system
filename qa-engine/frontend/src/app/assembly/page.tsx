"use client";

/**
 * Assembly preview page — select role + workflow → view assembled prompt.
 *
 * Phase 1: Placeholder with selector.
 * Phase 3: Full implementation with rendered output, copy, download.
 */

import { useState } from "react";
import { ROLES, WORKFLOWS, getRolesGrouped, ROLE_GROUP_ORDER } from "@/lib/constants";
import { Layers } from "lucide-react";

export default function AssemblyPage() {
  const [selectedRole, setSelectedRole] = useState("");
  const [selectedWorkflow, setSelectedWorkflow] = useState("");

  const groupedRoles = getRolesGrouped();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Assembly Preview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Preview the fully assembled system prompt for any role + workflow combination.
        </p>
      </div>

      {/* Selector row */}
      <div className="flex gap-4">
        <div className="flex-1">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Role</label>
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          >
            <option value="">Select role...</option>
            {ROLE_GROUP_ORDER.map((group) => (
              <optgroup key={group} label={group}>
                {groupedRoles[group]?.map((role) => (
                  <option key={role.code} value={role.code}>
                    {role.code.toUpperCase()} — {role.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Workflow</label>
          <select
            value={selectedWorkflow}
            onChange={(e) => setSelectedWorkflow(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          >
            <option value="">Select workflow...</option>
            {Object.entries(WORKFLOWS).map(([code, name]) => (
              <option key={code} value={code}>{name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            disabled={!selectedRole || !selectedWorkflow}
            className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Assemble
          </button>
        </div>
      </div>

      {/* Output placeholder */}
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
        <Layers className="h-8 w-8 text-muted-foreground" />
        <p className="mt-3 text-sm text-muted-foreground">
          Select a role and workflow, then click Assemble to preview.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Full assembly with collapsible sections will be built in Phase 3.
        </p>
      </div>
    </div>
  );
}
