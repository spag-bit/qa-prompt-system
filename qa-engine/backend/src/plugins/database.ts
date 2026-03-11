/**
 * Database plugin — decorates Fastify instance with Drizzle ORM client.
 *
 * Usage in routes: fastify.db.select().from(modules)...
 */

import fp from "fastify-plugin";
import type { FastifyInstance } from "fastify";
import { db, pool } from "../db/index.js";
import type { Database } from "../db/index.js";

declare module "fastify" {
  interface FastifyInstance {
    db: Database;
  }
}

async function databasePlugin(fastify: FastifyInstance): Promise<void> {
  fastify.decorate("db", db);

  fastify.addHook("onClose", async () => {
    fastify.log.info("Closing database connection pool");
    await pool.end();
  });

  fastify.log.info("Database plugin registered");
}

export default fp(databasePlugin, {
  name: "database",
  dependencies: [],
});
