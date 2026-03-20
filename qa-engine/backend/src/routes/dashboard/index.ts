/**
 * Dashboard routes — aggregated stats for the dashboard page.
 *
 * Routes:
 *   GET /api/dashboard/stats — System-wide counts and recent sessions.
 */

import type { FastifyInstance } from "fastify";
import { sql, desc, eq } from "drizzle-orm";
import { sessions, modules, assembledPrompts, messages } from "../../db/schema.js";

export default async function dashboardRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * GET /api/dashboard/stats — Aggregated dashboard data.
   *
   * Returns:
   *   - counts: sessions, activeModules, cachedPrompts, totalMessages
   *   - recentSessions: last 10 sessions with basic info
   *   - roleDistribution: count of sessions per role code
   */
  fastify.get("/api/dashboard/stats", async (_request, reply) => {
    const [
      sessionCount,
      moduleCount,
      promptCount,
      messageCount,
      recentSessions,
      roleDistribution,
    ] = await Promise.all([
      // Total sessions
      fastify.db
        .select({ count: sql<number>`count(*)::int` })
        .from(sessions),

      // Active modules
      fastify.db
        .select({ count: sql<number>`count(*)::int` })
        .from(modules)
        .where(eq(modules.isActive, true)),

      // Cached assembled prompts
      fastify.db
        .select({ count: sql<number>`count(*)::int` })
        .from(assembledPrompts),

      // Total messages
      fastify.db
        .select({ count: sql<number>`count(*)::int` })
        .from(messages),

      // Recent 10 sessions
      fastify.db
        .select({
          id: sessions.id,
          title: sessions.title,
          roleCode: sessions.roleCode,
          workflowCode: sessions.workflowCode,
          status: sessions.status,
          messageCount: sessions.messageCount,
          createdAt: sessions.createdAt,
        })
        .from(sessions)
        .orderBy(desc(sessions.createdAt))
        .limit(10),

      // Sessions per role
      fastify.db
        .select({
          roleCode: sessions.roleCode,
          count: sql<number>`count(*)::int`,
        })
        .from(sessions)
        .groupBy(sessions.roleCode),
    ]);

    return reply.send({
      data: {
        counts: {
          sessions: sessionCount[0]?.count ?? 0,
          activeModules: moduleCount[0]?.count ?? 0,
          cachedPrompts: promptCount[0]?.count ?? 0,
          totalMessages: messageCount[0]?.count ?? 0,
        },
        recentSessions,
        roleDistribution: Object.fromEntries(
          roleDistribution.map((r) => [r.roleCode, r.count])
        ),
      },
    });
  });
}
