/**
 * Frontend constants — role and workflow maps for UI rendering.
 *
 * Duplicated from backend (single source of truth is backend/src/lib/assembler/).
 * These are used for dropdowns, badges, and the role×workflow grid.
 */

/** Role metadata for UI rendering. */
export interface RoleInfo {
  name: string;
  group: "Requirements" | "Engineering" | "Specialist" | "Leadership";
  primary: string[];
}

/** All valid roles with display names and primary workflow mappings. */
export const ROLES: Record<string, RoleInfo> = {
  // Requirements and business layer
  po:   { name: "Product Owner",              group: "Requirements",  primary: ["wf5_at"] },
  ba:   { name: "Business Analyst",           group: "Requirements",  primary: ["wf5_at", "wf8_tr"] },

  // Engineering layer
  jsqe: { name: "Junior SQE Engineer",        group: "Engineering",   primary: ["wf1_tmt"] },
  sqe:  { name: "SQE Engineer",               group: "Engineering",   primary: ["wf4_td", "wf6_ta", "wf11_te"] },
  ssqe: { name: "Senior SQE Engineer",        group: "Engineering",   primary: ["wf7_rv", "wf5_at"] },
  tae:  { name: "Test Automation Engineer",    group: "Engineering",   primary: ["wf2_tf", "wf6_ta", "wf10_ps"] },

  // Specialist layer
  pe:   { name: "Performance Engineer",        group: "Specialist",    primary: ["wf9_nr"] },
  se:   { name: "Security Engineer",           group: "Specialist",    primary: ["wf9_nr"] },

  // Leadership and governance layer
  ql:   { name: "QA Lead",                     group: "Leadership",    primary: ["wf7_rv", "wf4_td"] },
  tm:   { name: "Test Manager",                group: "Leadership",    primary: ["wf8_tr", "wf3_ci"] },
  qaa:  { name: "QA Architect",                group: "Leadership",    primary: ["wf2_tf", "wf3_ci", "wf7_rv", "wf10_ps"] },
};

/** All valid workflows with display names. */
export const WORKFLOWS: Record<string, string> = {
  wf1_tmt:  "WF-1 Teach Me Testing",
  wf2_tf:   "WF-2 Framework Setup",
  wf3_ci:   "WF-3 CI/CD Integration",
  wf4_td:   "WF-4 Test Design",
  wf5_at:   "WF-5 ATDD",
  wf6_ta:   "WF-6 Test Automation",
  wf7_rv:   "WF-7 Test Review",
  wf8_tr:   "WF-8 Requirements Tracing",
  wf9_nr:   "WF-9 NFR Assessment",
  wf10_ps:  "WF-10 Project Scaffolding",
  wf11_te:  "WF-11 Test Execution",
};

/** Role group order for grouped dropdowns. */
export const ROLE_GROUP_ORDER = ["Requirements", "Engineering", "Specialist", "Leadership"] as const;

/** Get roles grouped by their layer. */
export function getRolesGrouped(): Record<string, Array<{ code: string; name: string }>> {
  const grouped: Record<string, Array<{ code: string; name: string }>> = {};

  for (const group of ROLE_GROUP_ORDER) {
    grouped[group] = [];
  }

  for (const [code, info] of Object.entries(ROLES)) {
    grouped[info.group]?.push({ code, name: info.name });
  }

  return grouped;
}
