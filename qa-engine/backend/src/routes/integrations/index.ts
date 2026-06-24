/**
 * Integration routes — manage external app connections (Jira, Jenkins, etc.).
 *
 * Routes:
 *   GET    /api/integrations/providers          — Supported providers + status
 *   GET    /api/integrations                     — List configs (token-stripped)
 *   POST   /api/integrations                     — Create config
 *   POST   /api/integrations/test-connection     — Test ad-hoc config (before save)
 *   GET    /api/integrations/:id                  — Get config
 *   PATCH  /api/integrations/:id                  — Update config
 *   DELETE /api/integrations/:id                  — Delete config
 *   POST   /api/integrations/:id/test             — Test a saved connection
 *   POST   /api/integrations/:id/sync             — Run a sync
 *   GET    /api/integrations/:id/sync-log         — Recent sync log
 *   POST   /api/integrations/:id/actions/:action  — Invoke a provider capability
 */

import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import * as svc from "../../services/integration.service.js";

const ExtraConfig = Type.Optional(Type.Record(Type.String(), Type.Unknown()));

export default async function integrationRoutes(fastify: FastifyInstance): Promise<void> {
  const secret = (): string => fastify.config.APP_ENCRYPTION_SECRET;

  /** GET /api/integrations/providers — supported providers + adapter status. */
  fastify.get("/api/integrations/providers", async (_request, reply) => {
    return reply.send({ data: svc.listProviders() });
  });

  /** GET /api/integrations — list configs. */
  fastify.get(
    "/api/integrations",
    {
      schema: {
        querystring: Type.Object({
          provider: Type.Optional(Type.String()),
          active: Type.Optional(Type.Boolean()),
        }),
      },
    },
    async (request, reply) => {
      const { provider, active } = request.query as { provider?: string; active?: boolean };
      const data = await svc.listIntegrations(fastify.db, { provider, isActive: active });
      return reply.send({ data });
    }
  );

  /** POST /api/integrations — create a config (token encrypted at rest). */
  fastify.post(
    "/api/integrations",
    {
      schema: {
        body: Type.Object({
          provider: Type.String({ minLength: 1, maxLength: 20 }),
          name: Type.String({ minLength: 1, maxLength: 100 }),
          baseUrl: Type.String({ minLength: 1, maxLength: 500 }),
          authToken: Type.String({ minLength: 1 }),
          projectKey: Type.Optional(Type.String({ maxLength: 100 })),
          extraConfig: ExtraConfig,
        }),
      },
    },
    async (request, reply) => {
      const body = request.body as {
        provider: string;
        name: string;
        baseUrl: string;
        authToken: string;
        projectKey?: string;
        extraConfig?: Record<string, unknown>;
      };
      const data = await svc.createIntegrationConfig(fastify.db, secret(), body);
      request.log.info({ provider: body.provider, name: body.name }, "Integration created");
      return reply.status(201).send({ data });
    }
  );

  /** POST /api/integrations/test-connection — test an unsaved config. */
  fastify.post(
    "/api/integrations/test-connection",
    {
      schema: {
        body: Type.Object({
          provider: Type.String({ minLength: 1, maxLength: 20 }),
          baseUrl: Type.String({ minLength: 1, maxLength: 500 }),
          authToken: Type.String({ minLength: 1 }),
          projectKey: Type.Optional(Type.String({ maxLength: 100 })),
          extraConfig: ExtraConfig,
        }),
      },
    },
    async (request, reply) => {
      const body = request.body as {
        provider: string;
        baseUrl: string;
        authToken: string;
        projectKey?: string;
        extraConfig?: Record<string, unknown>;
      };
      const result = await svc.testAdHocConnection(body);
      return reply.send({ data: result });
    }
  );

  /** GET /api/integrations/:id — get a single config. */
  fastify.get(
    "/api/integrations/:id",
    {
      schema: {
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const data = await svc.getIntegration(fastify.db, id);
      return reply.send({ data });
    }
  );

  /** PATCH /api/integrations/:id — update a config. */
  fastify.patch(
    "/api/integrations/:id",
    {
      schema: {
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
        body: Type.Object({
          name: Type.Optional(Type.String({ minLength: 1, maxLength: 100 })),
          baseUrl: Type.Optional(Type.String({ minLength: 1, maxLength: 500 })),
          authToken: Type.Optional(Type.String({ minLength: 1 })),
          projectKey: Type.Optional(Type.String({ maxLength: 100 })),
          extraConfig: ExtraConfig,
          isActive: Type.Optional(Type.Boolean()),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const patch = request.body as {
        name?: string;
        baseUrl?: string;
        authToken?: string;
        projectKey?: string;
        extraConfig?: Record<string, unknown>;
        isActive?: boolean;
      };
      const data = await svc.updateIntegrationConfig(fastify.db, secret(), id, patch);
      return reply.send({ data });
    }
  );

  /** DELETE /api/integrations/:id — delete a config. */
  fastify.delete(
    "/api/integrations/:id",
    {
      schema: {
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await svc.deleteIntegrationConfig(fastify.db, id);
      request.log.info({ integrationId: id }, "Integration deleted");
      return reply.send({ message: "Integration deleted" });
    }
  );

  /** POST /api/integrations/:id/test — test a saved connection. */
  fastify.post(
    "/api/integrations/:id/test",
    {
      schema: {
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const result = await svc.testConnection(fastify.db, secret(), id);
      return reply.send({ data: result });
    }
  );

  /** POST /api/integrations/:id/sync — run a sync. */
  fastify.post(
    "/api/integrations/:id/sync",
    {
      schema: {
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const result = await svc.runSync(fastify.db, secret(), id);
      return reply.send({ data: result });
    }
  );

  /** GET /api/integrations/:id/sync-log — recent sync history. */
  fastify.get(
    "/api/integrations/:id/sync-log",
    {
      schema: {
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
        querystring: Type.Object({
          limit: Type.Optional(Type.Number({ minimum: 1, maximum: 200, default: 50 })),
        }),
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { limit = 50 } = request.query as { limit?: number };
      const data = await svc.getSyncLog(fastify.db, id, limit);
      return reply.send({ data });
    }
  );

  /** POST /api/integrations/:id/actions/:action — invoke a provider capability. */
  fastify.post(
    "/api/integrations/:id/actions/:action",
    {
      schema: {
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
          action: Type.String({ minLength: 1, maxLength: 50 }),
        }),
        body: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
      },
    },
    async (request, reply) => {
      const { id, action } = request.params as { id: string; action: string };
      const params = (request.body as Record<string, unknown> | undefined) ?? {};
      const result = await svc.runAction(fastify.db, secret(), id, action, params);
      return reply.send({ data: result });
    }
  );
}
