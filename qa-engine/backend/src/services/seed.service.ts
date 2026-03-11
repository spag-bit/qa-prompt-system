/**
 * Seed service — imports all .md module files from qa-prompt-system/ into the database.
 *
 * Module discovery:
 *   personas/*.md   → category: "persona"
 *   workflows/*.md  → category: "workflow"
 *   rules/*.md      → category: "rule"
 *   context/*.md    → category: "context"
 *   response/*.md   → category: "response"
 *   integration/*.md → category: "integration"
 *   scenarios/*.md  → category: "scenario"
 *
 * Slug is derived from the filename (without extension).
 * Name is derived from the first heading (# ...) in the file content.
 */

import { readdir, readFile } from "node:fs/promises";
import { resolve, basename, extname } from "node:path";
import { eq, and } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { modules, moduleVersions } from "../db/schema.js";
import type { ModuleCategory } from "../lib/constants.js";

/** Maps filesystem directory names to module categories. */
const DIRECTORY_CATEGORY_MAP: Record<string, ModuleCategory> = {
  personas:    "persona",
  workflows:   "workflow",
  rules:       "rule",
  context:     "context",
  response:    "response",
  integration: "integration",
  scenarios:   "scenario",
};

/** Path to the qa-prompt-system directory. */
const QA_PROMPT_SYSTEM_ROOT = resolve(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "qa-prompt-system"
);

/**
 * Extract the display name from the first markdown heading in file content.
 *
 * Looks for: # Persona: SQE Engineer  →  "SQE Engineer"
 *            # WF-4 Test Design       →  "WF-4 Test Design"
 *
 * Falls back to the slug if no heading is found.
 *
 * @param content  - Markdown file content.
 * @param fallback - Fallback name if no heading found.
 * @returns Extracted name string.
 */
function extractName(content: string, fallback: string): string {
  const headingMatch = content.match(/^#\s+(?:Persona:\s*|Workflow:\s*)?(.+)$/m);
  if (headingMatch?.[1]) {
    return headingMatch[1].trim();
  }
  // Try to make slug human-readable
  return fallback
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Discover and read all .md files in a directory.
 *
 * @param dirPath  - Absolute path to the directory.
 * @param category - Module category for these files.
 * @returns Array of module data objects ready for database insertion.
 */
async function discoverModules(
  dirPath: string,
  category: ModuleCategory
): Promise<
  Array<{
    category: ModuleCategory;
    slug: string;
    name: string;
    content: string;
    filePath: string;
  }>
> {
  let entries: string[];
  try {
    entries = await readdir(dirPath);
  } catch {
    return [];
  }

  const mdFiles = entries.filter((f) => extname(f) === ".md");
  const results = [];

  for (const file of mdFiles) {
    const fullPath = resolve(dirPath, file);
    const content = await readFile(fullPath, "utf-8");
    const slug = basename(file, ".md");
    const dirName = basename(dirPath);
    const relPath = `${dirName}/${file}`;

    results.push({
      category,
      slug,
      name: extractName(content, slug),
      content,
      filePath: relPath,
    });
  }

  return results;
}

/**
 * Seed all modules from the qa-prompt-system filesystem into the database.
 *
 * Uses upsert logic — existing modules (matched by category + slug) are updated
 * only if the content has changed. New modules are inserted.
 *
 * @param db - Drizzle database client.
 * @returns Summary of seed operation (inserted, updated, skipped counts).
 */
export async function seedModules(
  db: Database
): Promise<{ inserted: number; updated: number; skipped: number }> {
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  // Also seed master_template.txt as a special "context" module
  const specialModules: Array<{
    category: ModuleCategory;
    slug: string;
    name: string;
    content: string;
    filePath: string;
  }> = [];

  try {
    const templateContent = await readFile(
      resolve(QA_PROMPT_SYSTEM_ROOT, "master_template.txt"),
      "utf-8"
    );
    specialModules.push({
      category: "context",
      slug: "master_template",
      name: "Master Template",
      content: templateContent,
      filePath: "master_template.txt",
    });
  } catch {
    // master_template.txt not found — skip
  }

  // Discover modules from all directories
  const allModules = [...specialModules];

  for (const [dirName, category] of Object.entries(DIRECTORY_CATEGORY_MAP)) {
    const dirPath = resolve(QA_PROMPT_SYSTEM_ROOT, dirName);
    const dirModules = await discoverModules(dirPath, category);
    allModules.push(...dirModules);
  }

  // Upsert each module
  for (const mod of allModules) {
    const existing = await db
      .select()
      .from(modules)
      .where(and(eq(modules.category, mod.category), eq(modules.slug, mod.slug)))
      .limit(1);

    if (existing.length === 0) {
      // Insert new module
      const [insertedModule] = await db.insert(modules).values(mod).returning();

      // Create initial version record
      if (insertedModule) {
        await db.insert(moduleVersions).values({
          moduleId: insertedModule.id,
          version: 1,
          content: mod.content,
          changeSummary: "Initial seed from filesystem",
        });
      }

      inserted++;
    } else {
      const existingModule = existing[0]!;

      if (existingModule.content !== mod.content) {
        // Content changed — update and create new version
        const newVersion = existingModule.version + 1;

        await db
          .update(modules)
          .set({
            content: mod.content,
            name: mod.name,
            version: newVersion,
            updatedAt: new Date(),
          })
          .where(eq(modules.id, existingModule.id));

        await db.insert(moduleVersions).values({
          moduleId: existingModule.id,
          version: newVersion,
          content: mod.content,
          changeSummary: "Re-seeded from filesystem (content changed)",
        });

        updated++;
      } else {
        skipped++;
      }
    }
  }

  return { inserted, updated, skipped };
}
