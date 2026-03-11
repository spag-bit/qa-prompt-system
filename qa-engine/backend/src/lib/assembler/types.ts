/**
 * Assembler type definitions.
 *
 * Ported from: qa-prompt-system/assembler.py (lines 40-73)
 */

/** Valid role codes (v3.2). */
export const ROLE_CODES = [
  "po", "ba", "jsqe", "sqe", "ssqe", "tae", "pe", "se", "ql", "tm", "qaa",
] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

/** Valid workflow codes (v3.2). */
export const WORKFLOW_CODES = [
  "wf1_tmt", "wf2_tf", "wf3_ci", "wf4_td", "wf5_at",
  "wf6_ta", "wf7_rv", "wf8_tr", "wf9_nr", "wf10_ps", "wf11_te",
] as const;

export type WorkflowCode = (typeof WORKFLOW_CODES)[number];

/** Role metadata including primary workflow mappings. */
export interface RoleInfo {
  name: string;
  primary: WorkflowCode[];
}

/** Type guard — checks if a string is a valid RoleCode. */
export function isValidRoleCode(code: string): code is RoleCode {
  return (ROLE_CODES as readonly string[]).includes(code.toLowerCase());
}

/** Type guard — checks if a string is a valid WorkflowCode. */
export function isValidWorkflowCode(code: string): code is WorkflowCode {
  return (WORKFLOW_CODES as readonly string[]).includes(code.toLowerCase());
}
