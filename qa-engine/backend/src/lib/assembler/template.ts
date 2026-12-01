/**
 * Template reader + placeholder substitution.
 *
 * Ported from: qa-prompt-system/assembler.py (lines 82-135)
 *
 * This module reads the master_template.txt and module .md files,
 * then substitutes all {placeholder} values to produce a complete prompt.
 *
 * Dual-source: reads from database first, falls back to filesystem.
 */

import type { RoleCode, WorkflowCode } from "./types.js";

/**
 * The 16 placeholder keys used in master_template.txt.
 *
 * Each maps to a module path or computed value.
 */
export interface PlaceholderSources {
  buildDate: string;
  roleCode: string;
  workflowCode: string;
  srcProtocol: string;
  riskPriorityMatrix: string;
  isoAlignment: string;
  persona: string;
  activeWorkflow: string;
  namingConventions: string;
  markerTaxonomy: string;
  assertionStandards: string;
  fixturePatterns: string;
  codeStandards: string;
  flakinessDetection: string;
  responseProtocol: string;
  integrationPoints: string;
}

/** The module-backed placeholder keys (everything except computed values). */
export type ModulePlaceholderKey =
  | "srcProtocol"
  | "riskPriorityMatrix"
  | "isoAlignment"
  | "persona"
  | "activeWorkflow"
  | "namingConventions"
  | "markerTaxonomy"
  | "assertionStandards"
  | "fixturePatterns"
  | "codeStandards"
  | "flakinessDetection"
  | "responseProtocol"
  | "integrationPoints";

/** A resolved module reference (where to find its content). */
export interface ModuleRef {
  category: string;
  slug: string;
  filePath: string;
}

/**
 * Module path mapping — maps placeholder keys to filesystem paths.
 *
 * Paths are relative to the qa-prompt-system/ root.
 * The role-specific persona path uses the role_code variable.
 * The workflow-specific path uses the workflow_code variable.
 */
export function getModulePathMap(
  roleCode: RoleCode,
  workflowCode: WorkflowCode
): Record<ModulePlaceholderKey, ModuleRef> {
  return {
    srcProtocol:         { category: "context",     slug: "src_protocol",          filePath: "context/src_protocol.md" },
    riskPriorityMatrix:  { category: "context",     slug: "risk_priority_matrix",  filePath: "context/risk_priority_matrix.md" },
    isoAlignment:        { category: "context",     slug: "iso_alignment",         filePath: "context/iso_alignment.md" },
    persona:             { category: "persona",     slug: roleCode,                filePath: `personas/${roleCode}.md` },
    activeWorkflow:      { category: "workflow",    slug: workflowCode,            filePath: `workflows/${workflowCode}.md` },
    namingConventions:   { category: "rule",        slug: "naming_conventions",    filePath: "rules/naming_conventions.md" },
    markerTaxonomy:      { category: "rule",        slug: "marker_taxonomy",       filePath: "rules/marker_taxonomy.md" },
    assertionStandards:  { category: "rule",        slug: "assertion_standards",   filePath: "rules/assertion_standards.md" },
    fixturePatterns:     { category: "rule",        slug: "fixture_patterns",      filePath: "rules/fixture_patterns.md" },
    codeStandards:       { category: "rule",        slug: "code_standards",        filePath: "rules/code_standards.md" },
    flakinessDetection:  { category: "rule",        slug: "flakiness_detection",   filePath: "rules/flakiness_detection.md" },
    responseProtocol:    { category: "response",    slug: "response_protocol",     filePath: "response/response_protocol.md" },
    integrationPoints:   { category: "integration", slug: "integration_points",    filePath: "integration/integration_points.md" },
  };
}

/**
 * Substitute all placeholders in the template string.
 *
 * Matches the exact replacement logic from assembler.py (lines 113-135):
 *   template.replace(placeholder, content)
 *
 * @param template - The master_template.txt content with {placeholder} values.
 * @param sources  - Resolved content for all 16 placeholders.
 * @returns The fully assembled prompt string.
 */
export function substituteTemplate(
  template: string,
  sources: PlaceholderSources
): string {
  const replacements: Record<string, string> = {
    "{build_date}":           sources.buildDate,
    "{role_code}":            sources.roleCode,
    "{workflow_code}":        sources.workflowCode,
    "{src_protocol}":         sources.srcProtocol,
    "{risk_priority_matrix}": sources.riskPriorityMatrix,
    "{iso_alignment}":        sources.isoAlignment,
    "{persona}":              sources.persona,
    "{active_workflow}":      sources.activeWorkflow,
    "{naming_conventions}":   sources.namingConventions,
    "{marker_taxonomy}":      sources.markerTaxonomy,
    "{assertion_standards}":  sources.assertionStandards,
    "{fixture_patterns}":     sources.fixturePatterns,
    "{code_standards}":       sources.codeStandards,
    "{flakiness_detection}":  sources.flakinessDetection,
    "{response_protocol}":    sources.responseProtocol,
    "{integration_points}":   sources.integrationPoints,
  };

  // Single pass: injected module content is never re-scanned, so literal
  // {placeholder} text inside a module (e.g. code samples) is left intact.
  return template.replace(/\{[a-z_]+\}/g, (match) => replacements[match] ?? match);
}
