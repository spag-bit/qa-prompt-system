/**
 * MCP tool implementations — filesystem-only assembler for IDE integration.
 *
 * No database dependency. Reads modules directly from qa-prompt-system/.
 */

import { readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";

// ── Role/Workflow definitions (mirrored from backend) ──

const ROLE_CODES = [
  "po", "ba", "jsqe", "sqe", "ssqe", "tae", "pe", "se", "ql", "tm", "qaa",
] as const;

type RoleCode = (typeof ROLE_CODES)[number];

const WORKFLOW_CODES = [
  "wf1_tmt", "wf2_tf", "wf3_ci", "wf4_td", "wf5_at",
  "wf6_ta", "wf7_rv", "wf8_tr", "wf9_nr", "wf10_ps", "wf11_te",
] as const;

type WorkflowCode = (typeof WORKFLOW_CODES)[number];

interface RoleInfo {
  name: string;
  primary: WorkflowCode[];
}

const ROLES: Record<RoleCode, RoleInfo> = {
  po:   { name: "Product Owner",           primary: ["wf5_at"] },
  ba:   { name: "Business Analyst",        primary: ["wf5_at", "wf8_tr"] },
  jsqe: { name: "Junior SQE Engineer",     primary: ["wf1_tmt"] },
  sqe:  { name: "SQE Engineer",            primary: ["wf4_td", "wf6_ta", "wf11_te"] },
  ssqe: { name: "Senior SQE Engineer",     primary: ["wf7_rv", "wf5_at"] },
  tae:  { name: "Test Automation Engineer", primary: ["wf2_tf", "wf6_ta", "wf10_ps"] },
  pe:   { name: "Performance Engineer",    primary: ["wf9_nr"] },
  se:   { name: "Security Engineer",       primary: ["wf9_nr"] },
  ql:   { name: "QA Lead",                 primary: ["wf7_rv", "wf4_td"] },
  tm:   { name: "Test Manager",            primary: ["wf8_tr", "wf3_ci"] },
  qaa:  { name: "QA Architect",            primary: ["wf2_tf", "wf3_ci", "wf7_rv", "wf10_ps"] },
};

const WORKFLOWS: Record<WorkflowCode, string> = {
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

// ── Module path mapping ──

function getModulePathMap(roleCode: RoleCode, workflowCode: WorkflowCode): Record<string, string> {
  return {
    srcProtocol:        "context/src_protocol.md",
    riskPriorityMatrix: "context/risk_priority_matrix.md",
    isoAlignment:       "context/iso_alignment.md",
    persona:            `personas/${roleCode}.md`,
    activeWorkflow:     `workflows/${workflowCode}.md`,
    namingConventions:  "rules/naming_conventions.md",
    markerTaxonomy:     "rules/marker_taxonomy.md",
    assertionStandards: "rules/assertion_standards.md",
    fixturePatterns:    "rules/fixture_patterns.md",
    codeStandards:      "rules/code_standards.md",
    flakinessDetection: "rules/flakiness_detection.md",
    responseProtocol:   "response/response_protocol.md",
    integrationPoints:  "integration/integration_points.md",
  };
}

// ── Resolve qa-prompt-system root ──

/** Resolve the qa-prompt-system directory. Uses QA_PROMPT_SYSTEM_ROOT env or default sibling path. */
function getSystemRoot(): string {
  if (process.env.QA_PROMPT_SYSTEM_ROOT) {
    return resolve(process.env.QA_PROMPT_SYSTEM_ROOT);
  }
  // Default: sibling of qa-engine directory
  return resolve(import.meta.dirname, "..", "..", "..", "qa-prompt-system");
}

async function readModule(systemRoot: string, relativePath: string): Promise<string> {
  const fullPath = join(systemRoot, relativePath);
  return readFile(fullPath, "utf-8");
}

// ── Tool implementations ──

export async function assemblePrompt(
  roleCode: string,
  workflowCode: string
): Promise<{ content: string; tokenEstimate: number; hash: string }> {
  const rc = roleCode.toLowerCase();
  const wc = workflowCode.toLowerCase();

  if (!(ROLE_CODES as readonly string[]).includes(rc)) {
    throw new Error(`Invalid role code: ${roleCode}. Valid: ${ROLE_CODES.join(", ")}`);
  }
  if (!(WORKFLOW_CODES as readonly string[]).includes(wc)) {
    throw new Error(`Invalid workflow code: ${workflowCode}. Valid: ${WORKFLOW_CODES.join(", ")}`);
  }

  const systemRoot = getSystemRoot();

  // Read master template
  const template = await readModule(systemRoot, "master_template.txt");

  // Read all module files in parallel
  const pathMap = getModulePathMap(rc as RoleCode, wc as WorkflowCode);
  const moduleEntries = Object.entries(pathMap);
  const moduleContents = await Promise.all(
    moduleEntries.map(([, path]) => readModule(systemRoot, path))
  );

  // Build replacement map
  const replacements: Record<string, string> = {
    "{build_date}": new Date().toISOString().split("T")[0]!,
    "{role_code}": rc,
    "{workflow_code}": wc,
  };

  for (let i = 0; i < moduleEntries.length; i++) {
    const key = moduleEntries[i]![0];
    // Convert camelCase to snake_case for placeholder matching
    const snakeKey = key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
    replacements[`{${snakeKey}}`] = moduleContents[i]!;
  }

  // Substitute
  let content = template;
  for (const [placeholder, value] of Object.entries(replacements)) {
    content = content.replaceAll(placeholder, value);
  }

  const tokenEstimate = Math.ceil(content.length / 4);
  const hash = createHash("sha256").update(content).digest("hex").slice(0, 16);

  return { content, tokenEstimate, hash };
}

export function listRoles(): Array<{ code: string; name: string; primaryWorkflows: string[] }> {
  return Object.entries(ROLES).map(([code, info]) => ({
    code,
    name: info.name,
    primaryWorkflows: info.primary as string[],
  }));
}

export function listWorkflows(): Array<{ code: string; name: string }> {
  return Object.entries(WORKFLOWS).map(([code, name]) => ({ code, name }));
}

export async function getModule(
  category: string,
  slug: string
): Promise<{ name: string; content: string }> {
  const systemRoot = getSystemRoot();

  // Map category to directory
  const dirMap: Record<string, string> = {
    persona: "personas",
    workflow: "workflows",
    rule: "rules",
    context: "context",
    response: "response",
    integration: "integration",
    scenario: "scenarios",
  };

  const dir = dirMap[category.toLowerCase()];
  if (!dir) {
    throw new Error(`Invalid category: ${category}. Valid: ${Object.keys(dirMap).join(", ")}`);
  }

  const filePath = `${dir}/${slug}.md`;
  const content = await readModule(systemRoot, filePath);

  // Extract name from first heading
  const headingMatch = content.match(/^#\s+(.+)$/m);
  const name = headingMatch ? headingMatch[1]! : slug;

  return { name, content };
}
