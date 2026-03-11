"use client";

/**
 * New Session page — role + workflow selector → start session.
 *
 * Phase 1: Selector UI with dropdowns.
 * Phase 4: Full implementation with session creation and redirect to chat.
 */

import { useState } from "react";
import { ROLES, WORKFLOWS, getRolesGrouped, ROLE_GROUP_ORDER } from "@/lib/constants";

export default function NewSessionPage() {
  const [selectedRole, setSelectedRole] = useState("");
  const [selectedWorkflow, setSelectedWorkflow] = useState("");

  const groupedRoles = getRolesGrouped();
  const roleInfo = selectedRole ? ROLES[selectedRole] : null;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-semibold text-foreground">New Session</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Select a role and workflow to start a new QA session with Claude.
        </p>
      </div>

      {/* Role selector */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground">
          Active Role
        </label>
        <select
          value={selectedRole}
          onChange={(e) => {
            setSelectedRole(e.target.value);
            setSelectedWorkflow("");
          }}
          className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
        >
          <option value="">Select a role...</option>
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
        {roleInfo && (
          <p className="text-xs text-muted-foreground">
            Primary workflows:{" "}
            {roleInfo.primary.map((wf) => WORKFLOWS[wf]).join(", ")}
          </p>
        )}
      </div>

      {/* Workflow selector */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground">
          Active Workflow
        </label>
        <select
          value={selectedWorkflow}
          onChange={(e) => setSelectedWorkflow(e.target.value)}
          className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
        >
          <option value="">Select a workflow...</option>
          {/* Primary workflows first (if role selected) */}
          {roleInfo && roleInfo.primary.length > 0 && (
            <optgroup label="Primary (recommended)">
              {roleInfo.primary.map((code) => (
                <option key={code} value={code}>
                  {WORKFLOWS[code]}
                </option>
              ))}
            </optgroup>
          )}
          {/* All workflows */}
          <optgroup label={roleInfo ? "All workflows" : "Workflows"}>
            {Object.entries(WORKFLOWS)
              .filter(([code]) => !roleInfo?.primary.includes(code))
              .map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
          </optgroup>
        </select>
      </div>

      {/* Start session button */}
      <button
        disabled={!selectedRole || !selectedWorkflow}
        className="w-full rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Start Session
      </button>

      {/* Preview of selected combination */}
      {selectedRole && selectedWorkflow && (
        <div className="rounded-xl border border-border bg-card p-6">
          <h3 className="text-sm font-medium text-foreground">Session Preview</h3>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Role</span>
              <span className="font-medium">
                {selectedRole.toUpperCase()} — {ROLES[selectedRole]?.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Workflow</span>
              <span className="font-medium">{WORKFLOWS[selectedWorkflow]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Primary match</span>
              <span className="font-medium">
                {roleInfo?.primary.includes(selectedWorkflow) ? "Yes" : "No (cross-role)"}
              </span>
            </div>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Chat streaming will be available in Phase 4.
          </p>
        </div>
      )}
    </div>
  );
}
