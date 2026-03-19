/**
 * Module routes — CRUD for personas, workflows, rules, and other prompt modules.
 *
 * Routes:
 *   GET    /api/modules              — List all modules (filterable by category)
 *   GET    /api/modules/:id          — Get single module by ID
 *   POST   /api/modules              — Create a new module
 *   PUT    /api/modules/:id          — Update module content (creates version)
 *   GET    /api/modules/:id/versions — Get version history for a module
 *   POST   /api/modules/seed         — Trigger re-seed from filesystem
 */

import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { eq, and, ilike, sql, desc } from "drizzle-orm";
import { modules, moduleVersions } from "../../db/schema.js";
import { NotFoundError, ValidationError, ConflictError } from "../../lib/errors.js";
import { MODULE_CATEGORIES, DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT } from "../../lib/constants.js";
import { seedModules } from "../../services/seed.service.js";

export default async function moduleRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * GET /api/modules — List modules with optional category filter.
   */
  fastify.get(
    "/api/modules",
    {
      schema: {
        querystring: Type.Object({
          category: Type.Optional(Type.String()),
          search: Type.Optional(Type.String()),
          limit: Type.Optional(Type.Number({ minimum: 1, maximum: MAX_PAGE_LIMIT, default: DEFAULT_PAGE_LIMIT })),
          offset: Type.Optional(Type.Number({ minimum: 0, default: 0 })),
        }),
      },
    },
    async (request, reply) => {
      const { category, search, limit = DEFAULT_PAGE_LIMIT, offset = 0 } = request.query as {
        category?: string;
        search?: string;
        limit?: number;
        offset?: number;
      };

      // Build conditions
      const conditions = [eq(modules.isActive, true)];

      if (category) {
        if (!MODULE_CATEGORIES.includes(category as typeof MODULE_CATEGORIES[number])) {
          throw new ValidationError(
            `Invalid category '${category}'. Valid: ${MODULE_CATEGORIES.join(", ")}`
          );
        }
        conditions.push(eq(modules.category, category));
      }

      if (search) {
        conditions.push(ilike(modules.name, `%${search}%`));
      }

      const whereClause = conditions.length > 1 ? and(...conditions) : conditions[0];

      // Fetch modules
      const [results, countResult] = await Promise.all([
        fastify.db
          .select()
          .from(modules)
          .where(whereClause)
          .orderBy(modules.category, modules.slug)
          .limit(limit)
          .offset(offset),
        fastify.db
          .select({ count: sql<number>`count(*)::int` })
          .from(modules)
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
   * GET /api/modules/:id — Get a single module by ID.
   */
  fastify.get(
    "/api/modules/:id",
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
        .from(modules)
        .where(eq(modules.id, id))
        .limit(1);

      const module = result[0];
      if (!module) {
        throw new NotFoundError("Module", id);
      }

      return reply.send({ data: module });
    }
  );

  /**
   * POST /api/modules — Create a new module.
   */
  fastify.post(
    "/api/modules",
    {
      schema: {
        body: Type.Object({
          category: Type.String(),
          slug: Type.String({ minLength: 1, maxLength: 50 }),
          name: Type.String({ minLength: 1, maxLength: 100 }),
          content: Type.String({ minLength: 1 }),
          filePath: Type.String({ minLength: 1, maxLength: 255 }),
        }),
      },
    },
    async (request, reply) => {
      const body = request.body as {
        category: string;
        slug: string;
        name: string;
        content: string;
        filePath: string;
      };

      if (!MODULE_CATEGORIES.includes(body.category as typeof MODULE_CATEGORIES[number])) {
        throw new ValidationError(
          `Invalid category '${body.category}'. Valid: ${MODULE_CATEGORIES.join(", ")}`
        );
      }

      // Check for duplicate category + slug
      const existing = await fastify.db
        .select({ id: modules.id })
        .from(modules)
        .where(and(eq(modules.category, body.category), eq(modules.slug, body.slug)))
        .limit(1);

      if (existing.length > 0) {
        throw new ConflictError(
          `Module with category '${body.category}' and slug '${body.slug}' already exists`
        );
      }

      // Insert module
      const [inserted] = await fastify.db.insert(modules).values(body).returning();

      // Create initial version
      if (inserted) {
        await fastify.db.insert(moduleVersions).values({
          moduleId: inserted.id,
          version: 1,
          content: body.content,
          changeSummary: "Initial creation",
        });
      }

      return reply.status(201).send({ data: inserted });
    }
  );

  /**
   * PUT /api/modules/:id — Update module content (creates a new version).
   */
  fastify.put(
    "/api/modules/:id",
    {
      schema: {
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
        }),
        body: Type.Object({
          content: Type.String({ minLength: 1 }),
          changeSummary: Type.Optional(Type.String({ maxLength: 500 })),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { content, changeSummary } = request.body as {
        content: string;
        changeSummary?: string;
      };

      // Fetch existing
      const existing = await fastify.db
        .select()
        .from(modules)
        .where(eq(modules.id, id))
        .limit(1);

      const module = existing[0];
      if (!module) {
        throw new NotFoundError("Module", id);
      }

      // Skip if content hasn't changed
      if (module.content === content) {
        return reply.send({ data: module, message: "No changes detected" });
      }

      const newVersion = module.version + 1;

      // Update module
      const [updated] = await fastify.db
        .update(modules)
        .set({
          content,
          version: newVersion,
          updatedAt: new Date(),
        })
        .where(eq(modules.id, id))
        .returning();

      // Create version record
      await fastify.db.insert(moduleVersions).values({
        moduleId: id,
        version: newVersion,
        content,
        changeSummary: changeSummary ?? `Version ${newVersion}`,
      });

      request.log.info({ moduleId: id, version: newVersion }, "Module updated");

      return reply.send({ data: updated });
    }
  );

  /**
   * GET /api/modules/:id/versions — Version history for a module.
   */
  fastify.get(
    "/api/modules/:id/versions",
    {
      schema: {
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      // Verify module exists
      const existing = await fastify.db
        .select({ id: modules.id })
        .from(modules)
        .where(eq(modules.id, id))
        .limit(1);

      if (existing.length === 0) {
        throw new NotFoundError("Module", id);
      }

      const versions = await fastify.db
        .select()
        .from(moduleVersions)
        .where(eq(moduleVersions.moduleId, id))
        .orderBy(desc(moduleVersions.version));

      return reply.send({ data: versions });
    }
  );

  /**
   * POST /api/modules/seed — Re-seed modules from filesystem.
   */
  fastify.post("/api/modules/seed", async (request, reply) => {
    request.log.info("Starting module seed from filesystem");

    const result = await seedModules(fastify.db);

    request.log.info(result, "Module seed complete");

    return reply.send({
      data: result,
      message: `Seed complete: ${result.inserted} inserted, ${result.updated} updated, ${result.skipped} unchanged`,
    });
  });
}
