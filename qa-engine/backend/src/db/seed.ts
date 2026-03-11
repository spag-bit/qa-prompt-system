/**
 * Database seed script — run with: pnpm db:seed
 *
 * Imports all .md module files from qa-prompt-system/ into the modules table.
 * Safe to re-run — uses upsert logic (updates changed, skips unchanged).
 */

import { db, pool } from "./index.js";
import { seedModules } from "../services/seed.service.js";

async function main(): Promise<void> {
  console.log("🌱 Seeding database from qa-prompt-system/...\n");

  try {
    const result = await seedModules(db);

    console.log("✅ Seed complete:");
    console.log(`   Inserted: ${result.inserted}`);
    console.log(`   Updated:  ${result.updated}`);
    console.log(`   Skipped:  ${result.skipped}`);
    console.log(`   Total:    ${result.inserted + result.updated + result.skipped}`);
  } catch (error) {
    console.error("❌ Seed failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
