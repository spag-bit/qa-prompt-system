/**
 * Seed prompt modules only when the database has not been seeded yet.
 *
 * This is safe to run on every development-container startup: module edits
 * made through the app are not overwritten after the initial seed.
 */

import { sql } from "drizzle-orm";
import { db, pool } from "./index.js";
import { modules } from "./schema.js";
import { seedModules } from "../services/seed.service.js";

async function main(): Promise<void> {
  try {
    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(modules);

    if ((result?.count ?? 0) > 0) {
      console.log("Prompt modules already exist; skipping initial seed.");
      return;
    }

    const seeded = await seedModules(db);
    const total = seeded.inserted + seeded.updated + seeded.skipped;
    if (total === 0) {
      throw new Error("No prompt modules were found to seed.");
    }

    console.log(`Seeded ${seeded.inserted} prompt modules.`);
  } catch (error) {
    console.error("Initial prompt-module seed failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
