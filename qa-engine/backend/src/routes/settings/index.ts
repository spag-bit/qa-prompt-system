/**
 * Settings routes — CRUD for application settings with API key encryption.
 *
 * Routes:
 *   GET    /api/settings          — List all settings (sensitive values masked)
 *   GET    /api/settings/:key     — Get a single setting by key
 *   PUT    /api/settings/:key     — Create or update a setting
 *   DELETE /api/settings/:key     — Delete a setting
 */

import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { eq } from "drizzle-orm";
import { settings } from "../../db/schema.js";
import { NotFoundError } from "../../lib/errors.js";
import { encrypt, decrypt } from "../../lib/crypto.js";

/** Keys that must be encrypted at rest. */
const ENCRYPTED_KEYS = new Set([
  "anthropic_api_key",
  "openai_api_key",
  "google_api_key",
  "openai_compatible_api_key",
  "jira_api_token",
  "jenkins_api_token",
  "gitlab_api_token",
  "github_api_token",
]);

/** Mask a sensitive value for display. */
function maskValue(value: string): string {
  if (value.length <= 8) return "••••••••";
  return value.slice(0, 4) + "••••••••" + value.slice(-4);
}

export default async function settingsRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * GET /api/settings — List all settings (sensitive values masked).
   */
  fastify.get("/api/settings", async (_request, reply) => {
    const results = await fastify.db.select().from(settings);

    const masked = results.map((s) => {
      if (s.isEncrypted) {
        try {
          const decrypted = decrypt(s.value, fastify.config.APP_ENCRYPTION_SECRET);
          return { ...s, value: maskValue(decrypted) };
        } catch {
          return { ...s, value: "••••••••" };
        }
      }
      return s;
    });

    return reply.send({ data: masked });
  });

  /**
   * GET /api/settings/:key — Get a single setting by key.
   *
   * Encrypted values are returned masked unless ?reveal=true.
   */
  fastify.get(
    "/api/settings/:key",
    {
      schema: {
        params: Type.Object({
          key: Type.String({ minLength: 1 }),
        }),
        querystring: Type.Object({
          reveal: Type.Optional(Type.Boolean({ default: false })),
        }),
      },
    },
    async (request, reply) => {
      const { key } = request.params as { key: string };
      const { reveal } = request.query as { reveal?: boolean };

      const result = await fastify.db
        .select()
        .from(settings)
        .where(eq(settings.key, key))
        .limit(1);

      const setting = result[0];
      if (!setting) {
        throw new NotFoundError("Setting", key);
      }

      if (setting.isEncrypted && !reveal) {
        try {
          const decrypted = decrypt(setting.value, fastify.config.APP_ENCRYPTION_SECRET);
          return reply.send({ data: { ...setting, value: maskValue(decrypted) } });
        } catch {
          return reply.send({ data: { ...setting, value: "••••••••" } });
        }
      }

      if (setting.isEncrypted && reveal) {
        try {
          const decrypted = decrypt(setting.value, fastify.config.APP_ENCRYPTION_SECRET);
          return reply.send({ data: { ...setting, value: decrypted } });
        } catch {
          return reply.send({ data: { ...setting, value: "[decryption failed]" } });
        }
      }

      return reply.send({ data: setting });
    }
  );

  /**
   * PUT /api/settings/:key — Create or update a setting.
   *
   * If the key is in ENCRYPTED_KEYS, the value is encrypted before storage.
   */
  fastify.put(
    "/api/settings/:key",
    {
      schema: {
        params: Type.Object({
          key: Type.String({ minLength: 1, maxLength: 100 }),
        }),
        body: Type.Object({
          value: Type.String(),
        }),
      },
    },
    async (request, reply) => {
      const { key } = request.params as { key: string };
      const { value } = request.body as { value: string };

      const shouldEncrypt = ENCRYPTED_KEYS.has(key);
      const storedValue = shouldEncrypt
        ? encrypt(value, fastify.config.APP_ENCRYPTION_SECRET)
        : value;

      // Upsert: check if setting exists
      const existing = await fastify.db
        .select({ id: settings.id })
        .from(settings)
        .where(eq(settings.key, key))
        .limit(1);

      if (existing.length > 0) {
        const [updated] = await fastify.db
          .update(settings)
          .set({
            value: storedValue,
            isEncrypted: shouldEncrypt,
            updatedAt: new Date(),
          })
          .where(eq(settings.key, key))
          .returning();

        const display = shouldEncrypt ? maskValue(value) : value;
        return reply.send({
          data: { ...updated, value: display },
          message: `Setting '${key}' updated`,
        });
      }

      // Insert new setting
      const [inserted] = await fastify.db
        .insert(settings)
        .values({
          key,
          value: storedValue,
          isEncrypted: shouldEncrypt,
        })
        .returning();

      const display = shouldEncrypt ? maskValue(value) : value;
      return reply.status(201).send({
        data: { ...inserted, value: display },
        message: `Setting '${key}' created`,
      });
    }
  );

  /**
   * DELETE /api/settings/:key — Delete a setting.
   */
  fastify.delete(
    "/api/settings/:key",
    {
      schema: {
        params: Type.Object({
          key: Type.String({ minLength: 1 }),
        }),
      },
    },
    async (request, reply) => {
      const { key } = request.params as { key: string };

      const result = await fastify.db
        .delete(settings)
        .where(eq(settings.key, key))
        .returning();

      if (result.length === 0) {
        throw new NotFoundError("Setting", key);
      }

      return reply.send({ message: `Setting '${key}' deleted` });
    }
  );
}
