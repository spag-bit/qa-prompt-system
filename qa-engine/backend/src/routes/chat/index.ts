/**
 * Chat routes — streaming conversation with a configured AI provider.
 *
 * Routes:
 *   POST /api/chat/:sessionId — Send user message, stream assistant response (SSE).
 *
 * SSE event protocol:
 *   event: delta    → { content: string }          Partial response text
 *   event: done     → { message: Message }          Saved assistant message
 *   event: error    → { error: string }             Error during streaming
 */

import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { eq, asc, sql } from "drizzle-orm";
import { sessions, messages, settings } from "../../db/schema.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";
import { decrypt } from "../../lib/crypto.js";
import { AI_PROVIDERS, isAiProvider } from "../../lib/ai-providers.js";
import { streamCompletion } from "../../services/ai-provider.js";

export default async function chatRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * POST /api/chat/:sessionId — Send a user message and stream assistant response.
   *
   * Request body: { content: string }
   * Response: SSE stream with delta/done/error events.
   */
  fastify.post(
    "/api/chat/:sessionId",
    {
      schema: {
        params: Type.Object({
          sessionId: Type.String({ format: "uuid" }),
        }),
        body: Type.Object({
          content: Type.String({ minLength: 1, maxLength: 100_000 }),
        }),
      },
    },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      const { content } = request.body as { content: string };

      // ── 1. Validate session exists ──
      const sessionResult = await fastify.db
        .select()
        .from(sessions)
        .where(eq(sessions.id, sessionId))
        .limit(1);

      const session = sessionResult[0];
      if (!session) {
        throw new NotFoundError("Session", sessionId);
      }

      if (session.status !== "active") {
        throw new ValidationError("Cannot send messages to an archived session");
      }

      // ── 2. Resolve the provider and its credentials ──
      if (!isAiProvider(session.aiProvider)) {
        throw new ValidationError(`Unsupported AI provider '${session.aiProvider}'.`);
      }

      const provider = session.aiProvider;
      const providerConfig = AI_PROVIDERS[provider];
      const model = session.aiModel.trim();
      if (!model) {
        throw new ValidationError("The session has no model configured.");
      }

      let apiKey: string | null = null;
      if (providerConfig.apiKeySetting) {
        const apiKeyResult = await fastify.db
          .select()
          .from(settings)
          .where(eq(settings.key, providerConfig.apiKeySetting))
          .limit(1);

        const apiKeySetting = apiKeyResult[0];
        if (!apiKeySetting && providerConfig.requiresApiKey) {
          throw new ValidationError(
            `${providerConfig.label} API key is not configured. Add it in Settings.`
          );
        }

        if (apiKeySetting) {
          try {
            apiKey = apiKeySetting.isEncrypted
              ? decrypt(apiKeySetting.value, fastify.config.APP_ENCRYPTION_SECRET)
              : apiKeySetting.value;
          } catch {
            throw new ValidationError(
              `Failed to decrypt the ${providerConfig.label} API key. Please re-save it in Settings.`
            );
          }
        }
      }

      let baseUrl: string | undefined;
      if (provider === "openai_compatible") {
        const baseUrlResult = await fastify.db
          .select()
          .from(settings)
          .where(eq(settings.key, "openai_compatible_base_url"))
          .limit(1);
        baseUrl = baseUrlResult[0]?.value;
        if (!baseUrl) {
          throw new ValidationError(
            "OpenAI-compatible base URL is not configured. Set it in Settings."
          );
        }
      }

      // ── 3. Save user message ──
      const [userMessage] = await fastify.db
        .insert(messages)
        .values({
          sessionId,
          role: "user",
          content,
        })
        .returning();

      // Update message count
      await fastify.db
        .update(sessions)
        .set({
          messageCount: sql`${sessions.messageCount} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(sessions.id, sessionId));

      // ── 4. Load conversation history ──
      const history = await fastify.db
        .select({ role: messages.role, content: messages.content })
        .from(messages)
        .where(eq(messages.sessionId, sessionId))
        .orderBy(asc(messages.createdAt));

      const conversation = history.map((message) => ({
        role: message.role as "user" | "assistant",
        content: message.content,
      }));

      // ── 5. Set up SSE response ──
      reply.raw.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });

      // Send user message confirmation
      reply.raw.write(
        `event: user_message\ndata: ${JSON.stringify({ message: userMessage })}\n\n`
      );

      // ── 6. Stream from the selected provider ──
      let fullContent = "";

      try {
        const tokenCount = await streamCompletion(
          {
            provider,
            model,
            apiKey,
            baseUrl,
            systemPrompt: session.systemPrompt,
            messages: conversation,
          },
          (text) => {
            fullContent += text;
            reply.raw.write(`event: delta\ndata: ${JSON.stringify({ content: text })}\n\n`);
          }
        );

        // ── 7. Save assistant message ──
        const [assistantMessage] = await fastify.db
          .insert(messages)
          .values({
            sessionId,
            role: "assistant",
            content: fullContent,
            tokenCount: tokenCount ?? undefined,
          })
          .returning();

        // Update message count
        await fastify.db
          .update(sessions)
          .set({
            messageCount: sql`${sessions.messageCount} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(sessions.id, sessionId));

        // Send done event
        reply.raw.write(
          `event: done\ndata: ${JSON.stringify({ message: assistantMessage })}\n\n`
        );
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error during streaming";

        request.log.error({ err, sessionId }, "Chat streaming error");

        reply.raw.write(
          `event: error\ndata: ${JSON.stringify({ error: errorMessage })}\n\n`
        );
      }

      reply.raw.end();

      // Tell Fastify we already handled the response
      return reply;
    }
  );
}
