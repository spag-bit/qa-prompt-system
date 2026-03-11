/**
 * Drizzle ORM client — singleton instance.
 *
 * Uses the `postgres` package (porsager/postgres) for the PostgreSQL connection.
 * The pool is created once and shared across the application.
 */

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

/** PostgreSQL connection pool. */
export const pool = postgres(DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
});

/** Drizzle ORM client with typed schema. */
export const db = drizzle(pool, { schema });

/** Type alias for the Drizzle client instance. */
export type Database = typeof db;
