/**
 * Health check route — GET /api/health
 *
 * Returns server status, database connectivity, and uptime.
 */

import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";

const startTime = Date.now();

export default async function healthRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get("/api/health", async (_request, reply) => {
    let dbStatus = "disconnected";

    try {
      await fastify.db.execute(sql`SELECT 1`);
      dbStatus = "connected";
    } catch {
      dbStatus = "error";
    }

    const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

    return reply.send({
      status: dbStatus === "connected" ? "ok" : "degraded",
      db: dbStatus,
      uptime: uptimeSeconds,
      timestamp: new Date().toISOString(),
    });
  });
}
