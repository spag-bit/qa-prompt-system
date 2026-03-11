/**
 * Assembler service — TypeScript port of qa-prompt-system/assembler.py.
 *
 * Dual-source module resolution:
 *   1. Database first — reads from `modules` table (supports web edits + versioning)
 *   2. Filesystem fallback — reads from qa-prompt-system/ directory (original .md files)
 *
 * The assembler reads the master_template.txt, resolves all 16 placeholder values,
 * and produces a fully assembled system prompt.
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { eq, and } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { modules } from "../db/schema.js";
import {
  isValidRoleCode,
  isValidWorkflowCode,
  type RoleCode,
  type WorkflowCode,
} from "../lib/assembler/types.js";
import { WORKFLOWS } from "../lib/assembler/workflows.js";
import {
  getModulePathMap,
  substituteTemplate,
  type PlaceholderSources,
} from "../lib/assembler/template.js";
import { ValidationError } from "../lib/errors.js";

/** Path to the qa-prompt-system directory (filesystem fallback). */
const QA_PROMPT_SYSTEM_ROOT = resolve(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "qa-prompt-system"
);

/**
 * Read a module's content from the database.
 *
 * @param db       - Drizzle database client.
 * @param category - Module category (persona, workflow, rule, etc.).
 * @param slug     - Module slug (sqe, wf4_td, naming_conventions, etc.).
 * @returns Module content string, or null if not found in DB.
 */
async function readFromDatabase(
  db: Database,
  category: string,
  slug: string
): Promise<string | null> {
  const result = await db
    .select({ content: modules.content })
    .from(modules)
    .where(and(eq(modules.category, category), eq(modules.slug, slug), eq(modules.isActive, true)))
    .limit(1);

  return result[0]?.content ?? null;
}

/**
 * Read a module's content from the filesystem.
 *
 * @param filePath - Relative path within qa-prompt-system/ (e.g., "personas/sqe.md").
 * @returns File content string, or a missing-file notice.
 */
async function readFromFilesystem(filePath: string): Promise<string> {
  const fullPath = resolve(QA_PROMPT_SYSTEM_ROOT, filePath);
  try {
    return await readFile(fullPath, "utf-8");
  } catch {
    return `[MODULE NOT FOUND: ${filePath}]`;
  }
}

/**
 * Read the master_template.txt from the filesystem.
 *
 * @returns Template content with {placeholder} values.
 */
async function readMasterTemplate(): Promise<string> {
  const templatePath = resolve(QA_PROMPT_SYSTEM_ROOT, "master_template.txt");
  return readFile(templatePath, "utf-8");
}

/**
 * Resolve a single module — database first, filesystem fallback.
 *
 * @param db       - Drizzle database client.
 * @param category - Module category.
 * @param slug     - Module slug.
 * @param filePath - Filesystem fallback path.
 * @returns Module content string.
 */
async function resolveModule(
  db: Database,
  category: string,
  slug: string,
  filePath: string
): Promise<string> {
  const dbContent = await readFromDatabase(db, category, slug);
  if (dbContent !== null) {
    return dbContent;
  }
  return readFromFilesystem(filePath);
}

/**
 * Estimate token count for a string.
 *
 * Uses a rough 4-characters-per-token approximation.
 * For accurate counts, use the Anthropic tokenizer.
 *
 * @param text - The text to estimate tokens for.
 * @returns Approximate token count.
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Compute SHA-256 hash of content for cache invalidation.
 *
 * @param content - The content to hash.
 * @returns Hex-encoded SHA-256 hash.
 */
function contentHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

/**
 * Assemble a complete system prompt for a given role + workflow combination.
 *
 * This is the TypeScript equivalent of assembler.py's `assemble_prompt()` function.
 *
 * @param db           - Drizzle database client.
 * @param roleCode     - Valid role code (po, ba, jsqe, sqe, ssqe, tae, pe, se, ql, tm, qaa).
 * @param workflowCode - Valid workflow code (wf1_tmt, wf2_tf, ..., wf11_te).
 * @returns Assembled prompt content, token estimate, and content hash.
 */
export async function assemblePrompt(
  db: Database,
  roleCode: string,
  workflowCode: string
): Promise<{ content: string; tokenEstimate: number; hash: string }> {
  const normalizedRole = roleCode.toLowerCase();
  const normalizedWorkflow = workflowCode.toLowerCase();

  if (!isValidRoleCode(normalizedRole)) {
    throw new ValidationError(
      `Unknown role '${roleCode}'. Valid roles: po, ba, jsqe, sqe, ssqe, tae, pe, se, ql, tm, qaa`
    );
  }

  if (!isValidWorkflowCode(normalizedWorkflow)) {
    throw new ValidationError(
      `Unknown workflow '${workflowCode}'. Valid workflows: wf1_tmt, wf2_tf, wf3_ci, wf4_td, wf5_at, wf6_ta, wf7_rv, wf8_tr, wf9_nr, wf10_ps, wf11_te`
    );
  }

  // Read the master template
  const template = await readMasterTemplate();

  // Build the module path map for this role + workflow
  const moduleMap = getModulePathMap(normalizedRole, normalizedWorkflow);

  // Resolve all modules in parallel (DB first, filesystem fallback)
  const [
    srcProtocol,
    riskPriorityMatrix,
    isoAlignment,
    persona,
    activeWorkflow,
    namingConventions,
    markerTaxonomy,
    assertionStandards,
    fixturePatterns,
    codeStandards,
    flakinessDetection,
    responseProtocol,
    integrationPoints,
  ] = await Promise.all([
    resolveModule(db, moduleMap.srcProtocol.category, moduleMap.srcProtocol.slug, moduleMap.srcProtocol.filePath),
    resolveModule(db, moduleMap.riskPriorityMatrix.category, moduleMap.riskPriorityMatrix.slug, moduleMap.riskPriorityMatrix.filePath),
    resolveModule(db, moduleMap.isoAlignment.category, moduleMap.isoAlignment.slug, moduleMap.isoAlignment.filePath),
    resolveModule(db, moduleMap.persona.category, moduleMap.persona.slug, moduleMap.persona.filePath),
    resolveModule(db, moduleMap.activeWorkflow.category, moduleMap.activeWorkflow.slug, moduleMap.activeWorkflow.filePath),
    resolveModule(db, moduleMap.namingConventions.category, moduleMap.namingConventions.slug, moduleMap.namingConventions.filePath),
    resolveModule(db, moduleMap.markerTaxonomy.category, moduleMap.markerTaxonomy.slug, moduleMap.markerTaxonomy.filePath),
    resolveModule(db, moduleMap.assertionStandards.category, moduleMap.assertionStandards.slug, moduleMap.assertionStandards.filePath),
    resolveModule(db, moduleMap.fixturePatterns.category, moduleMap.fixturePatterns.slug, moduleMap.fixturePatterns.filePath),
    resolveModule(db, moduleMap.codeStandards.category, moduleMap.codeStandards.slug, moduleMap.codeStandards.filePath),
    resolveModule(db, moduleMap.flakinessDetection.category, moduleMap.flakinessDetection.slug, moduleMap.flakinessDetection.filePath),
    resolveModule(db, moduleMap.responseProtocol.category, moduleMap.responseProtocol.slug, moduleMap.responseProtocol.filePath),
    resolveModule(db, moduleMap.integrationPoints.category, moduleMap.integrationPoints.slug, moduleMap.integrationPoints.filePath),
  ]);

  // Build placeholder sources
  const sources: PlaceholderSources = {
    buildDate: new Date().toISOString().split("T")[0] ?? new Date().toISOString(),
    roleCode: normalizedRole.toUpperCase(),
    workflowCode: WORKFLOWS[normalizedWorkflow],
    srcProtocol,
    riskPriorityMatrix,
    isoAlignment,
    persona,
    activeWorkflow,
    namingConventions,
    markerTaxonomy,
    assertionStandards,
    fixturePatterns,
    codeStandards,
    flakinessDetection,
    responseProtocol,
    integrationPoints,
  };

  // Perform template substitution
  const content = substituteTemplate(template, sources);
  const hash = contentHash(content);
  const tokenEstimate = estimateTokens(content);

  return { content, tokenEstimate, hash };
}
