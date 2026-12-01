/**
 * Session routes — CRUD for chat sessions + message listing.
 *
 * Routes:
 *   GET    /api/sessions              — List sessions (filterable)
 *   POST   /api/sessions              — Create session (auto-assembles prompt)
 *   GET    /api/sessions/:id          — Get session details
 *   PATCH  /api/sessions/:id          — Update session (title, status)
 *   DELETE /api/sessions/:id          — Delete session + cascade messages
 *   GET    /api/sessions/:id/messages — Paginated messages for a session
 */

import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { eq, and, desc, asc, sql, ilike, gt, inArray } from "drizzle-orm";
import { sessions, messages, settings } from "../../db/schema.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";
import {
  SESSION_STATUSES,
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
} from "../../lib/constants.js";
import { assemblePrompt } from "../../services/assembler.js";
import { ROLES } from "../../lib/assembler/roles.js";
import { WORKFLOWS } from "../../lib/assembler/workflows.js";
import { isValidRoleCode, isValidWorkflowCode } from "../../lib/assembler/types.js";
import { AI_PROVIDERS, isAiProvider } from "../../lib/ai-providers.js";

export default async function sessionRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * GET /api/sessions — List sessions with optional filters.
   */
  fastify.get(
    "/api/sessions",
    {
      schema: {
        querystring: Type.Object({
          role: Type.Optional(Type.String()),
          workflow: Type.Optional(Type.String()),
          status: Type.Optional(Type.String()),
          search: Type.Optional(Type.String()),
          limit: Type.Optional(
            Type.Number({ minimum: 1, maximum: MAX_PAGE_LIMIT, default: DEFAULT_PAGE_LIMIT })
          ),
          offset: Type.Optional(Type.Number({ minimum: 0, default: 0 })),
        }),
      },
    },
    async (request, reply) => {
      const {
        role,
        workflow,
        status,
        search,
        limit = DEFAULT_PAGE_LIMIT,
        offset = 0,
      } = request.query as {
        role?: string;
        workflow?: string;
        status?: string;
        search?: string;
        limit?: number;
        offset?: number;
      };

      const conditions = [];

      if (role) {
        conditions.push(eq(sessions.roleCode, role));
      }
      if (workflow) {
        conditions.push(eq(sessions.workflowCode, workflow));
      }
      if (status) {
        if (!SESSION_STATUSES.includes(status as (typeof SESSION_STATUSES)[number])) {
          throw new ValidationError(
            `Invalid status '${status}'. Valid: ${SESSION_STATUSES.join(", ")}`
          );
        }
        conditions.push(eq(sessions.status, status));
      }
      if (search) {
        conditions.push(ilike(sessions.title, `%${search}%`));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const [results, countResult] = await Promise.all([
        fastify.db
          .select()
          .from(sessions)
          .where(whereClause)
          .orderBy(desc(sessions.createdAt))
          .limit(limit)
          .offset(offset),
        fastify.db
          .select({ count: sql<number>`count(*)::int` })
          .from(sessions)
          .where(whereClause),
      ]);

      const total = countResult[0]?.count ?? 0;

      return reply.send({
        data: results,
        total,
        hasMore: offset + limit < total,
      });
    }
  );

  /**
   * POST /api/sessions — Create a new chat session.
   *
   * Auto-assembles the system prompt for the role + workflow combination.
   */
  fastify.post(
    "/api/sessions",
    {
      schema: {
        body: Type.Object({
          roleCode: Type.String(),
          workflowCode: Type.String(),
          title: Type.Optional(Type.String({ maxLength: 255 })),
          aiProvider: Type.Optional(Type.String({ minLength: 1, maxLength: 30 })),
          aiModel: Type.Optional(Type.String({ minLength: 1, maxLength: 100 })),
        }),
      },
    },
    async (request, reply) => {
      const { roleCode, workflowCode, title, aiProvider, aiModel } = request.body as {
        roleCode: string;
        workflowCode: string;
        title?: string;
        aiProvider?: string;
        aiModel?: string;
      };

      const normalizedRole = roleCode.toLowerCase();
      const normalizedWorkflow = workflowCode.toLowerCase();

      if (!isValidRoleCode(normalizedRole)) {
        throw new ValidationError(`Unknown role '${roleCode}'`);
      }
      if (!isValidWorkflowCode(normalizedWorkflow)) {
        throw new ValidationError(`Unknown workflow '${workflowCode}'`);
      }

      const aiSettings = await fastify.db
        .select({ key: settings.key, value: settings.value })
        .from(settings)
        .where(inArray(settings.key, ["default_ai_provider", "default_ai_model"]));
      const defaultProvider = aiSettings.find((setting) => setting.key === "default_ai_provider")?.value
        ?? "anthropic";
      const defaultModel = aiSettings.find((setting) => setting.key === "default_ai_model")?.value;
      const normalizedAiProvider = (aiProvider ?? defaultProvider).toLowerCase();

      if (!isAiProvider(normalizedAiProvider)) {
        throw new ValidationError(`Unknown AI provider '${normalizedAiProvider}'`);
      }

      const selectedModel =
        aiModel?.trim() ||
        (normalizedAiProvider === defaultProvider
          ? defaultModel
          : AI_PROVIDERS[normalizedAiProvider].defaultModel);
      if (!selectedModel) {
        throw new ValidationError(
          `Select a model for ${AI_PROVIDERS[normalizedAiProvider].label} before creating a session.`
        );
      }

      // Auto-generate title if not provided
      const roleName = ROLES[normalizedRole].name;
      const workflowName = WORKFLOWS[normalizedWorkflow];
      const sessionTitle =
        title || `${roleName} — ${workflowName}`;

      // Assemble the system prompt
      const { content: systemPrompt } = await assemblePrompt(
        fastify.db,
        normalizedRole,
        normalizedWorkflow
      );

      const [session] = await fastify.db
        .insert(sessions)
        .values({
          title: sessionTitle,
          roleCode: normalizedRole,
          workflowCode: normalizedWorkflow,
          systemPrompt,
          aiProvider: normalizedAiProvider,
          aiModel: selectedModel,
        })
        .returning();

      request.log.info(
        { sessionId: session!.id, role: normalizedRole, workflow: normalizedWorkflow },
        "Session created"
      );

      return reply.status(201).send({ data: session });
    }
  );

  /**
   * GET /api/sessions/:id — Get a single session by ID.
   */
  fastify.get(
    "/api/sessions/:id",
    {
      schema: {
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      const result = await fastify.db
        .select()
        .from(sessions)
        .where(eq(sessions.id, id))
        .limit(1);

      const session = result[0];
      if (!session) {
        throw new NotFoundError("Session", id);
      }

      return reply.send({ data: session });
    }
  );

  /**
   * PATCH /api/sessions/:id — Update session metadata.
   */
  fastify.patch(
    "/api/sessions/:id",
    {
      schema: {
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
        }),
        body: Type.Object({
          title: Type.Optional(Type.String({ minLength: 1, maxLength: 255 })),
          status: Type.Optional(Type.String()),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { title, status } = request.body as {
        title?: string;
        status?: string;
      };

      if (status && !SESSION_STATUSES.includes(status as (typeof SESSION_STATUSES)[number])) {
        throw new ValidationError(
          `Invalid status '${status}'. Valid: ${SESSION_STATUSES.join(", ")}`
        );
      }

      // Check session exists
      const existing = await fastify.db
        .select({ id: sessions.id })
        .from(sessions)
        .where(eq(sessions.id, id))
        .limit(1);

      if (existing.length === 0) {
        throw new NotFoundError("Session", id);
      }

      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (title !== undefined) updateData.title = title;
      if (status !== undefined) updateData.status = status;

      const [updated] = await fastify.db
        .update(sessions)
        .set(updateData)
        .where(eq(sessions.id, id))
        .returning();

      return reply.send({ data: updated });
    }
  );

  /**
   * DELETE /api/sessions/:id — Delete a session and all its messages.
   */
  fastify.delete(
    "/api/sessions/:id",
    {
      schema: {
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      const result = await fastify.db
        .delete(sessions)
        .where(eq(sessions.id, id))
        .returning();

      if (result.length === 0) {
        throw new NotFoundError("Session", id);
      }

      request.log.info({ sessionId: id }, "Session deleted");

      return reply.send({ message: "Session deleted" });
    }
  );

  /**
   * GET /api/sessions/:id/messages — Paginated messages for a session.
   *
   * Supports cursor-based pagination via ?cursor=uuid.
   */
  fastify.get(
    "/api/sessions/:id/messages",
    {
      schema: {
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
        }),
        querystring: Type.Object({
          limit: Type.Optional(
            Type.Number({ minimum: 1, maximum: MAX_PAGE_LIMIT, default: DEFAULT_PAGE_LIMIT })
          ),
          cursor: Type.Optional(Type.String({ format: "uuid" })),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { limit = DEFAULT_PAGE_LIMIT, cursor } = request.query as {
        limit?: number;
        cursor?: string;
      };

      // Verify session exists
      const sessionResult = await fastify.db
        .select({ id: sessions.id })
        .from(sessions)
        .where(eq(sessions.id, id))
        .limit(1);

      if (sessionResult.length === 0) {
        throw new NotFoundError("Session", id);
      }

      // Build query conditions
      const conditions = [eq(messages.sessionId, id)];

      if (cursor) {
        // Get the cursor message's createdAt for comparison
        const cursorMsg = await fastify.db
          .select({ createdAt: messages.createdAt })
          .from(messages)
          .where(eq(messages.id, cursor))
          .limit(1);

        if (cursorMsg[0]) {
          conditions.push(gt(messages.createdAt, cursorMsg[0].createdAt));
        }
      }

      const whereClause = conditions.length > 1 ? and(...conditions) : conditions[0];

      const results = await fastify.db
        .select()
        .from(messages)
        .where(whereClause)
        .orderBy(asc(messages.createdAt))
        .limit(limit + 1); // Fetch one extra to check hasMore

      const hasMore = results.length > limit;
      const data = hasMore ? results.slice(0, limit) : results;
      const nextCursor = hasMore ? data[data.length - 1]?.id : undefined;

      return reply.send({
        data,
        hasMore,
        nextCursor,
      });
    }
  );
}
