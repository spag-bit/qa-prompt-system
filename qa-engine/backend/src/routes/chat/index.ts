/**
 * Chat routes — streaming conversation with Claude via Anthropic SDK.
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
import Anthropic from "@anthropic-ai/sdk";
import { eq, asc, sql } from "drizzle-orm";
import { sessions, messages, settings } from "../../db/schema.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";
import { decrypt } from "../../lib/crypto.js";

/** Max tokens for Claude response. */
const MAX_TOKENS = 8192;

/** Claude model to use. */
const CLAUDE_MODEL = "claude-sonnet-4-20250514";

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

      // ── 2. Retrieve API key from settings ──
      const apiKeyResult = await fastify.db
        .select()
        .from(settings)
        .where(eq(settings.key, "anthropic_api_key"))
        .limit(1);

      const apiKeySetting = apiKeyResult[0];
      if (!apiKeySetting) {
        throw new ValidationError(
          "Anthropic API key not configured. Go to Settings to add your API key."
        );
      }

      let apiKey: string;
      try {
        apiKey = apiKeySetting.isEncrypted
          ? decrypt(apiKeySetting.value, fastify.config.APP_ENCRYPTION_SECRET)
          : apiKeySetting.value;
      } catch {
        throw new ValidationError("Failed to decrypt API key. Please re-save it in Settings.");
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

      // Build Anthropic messages array
      const anthropicMessages: Array<{ role: "user" | "assistant"; content: string }> =
        history.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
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

      // ── 6. Stream from Claude ──
      const client = new Anthropic({ apiKey });

      let fullContent = "";

      try {
        const stream = client.messages.stream({
          model: CLAUDE_MODEL,
          max_tokens: MAX_TOKENS,
          system: session.systemPrompt,
          messages: anthropicMessages,
        });

        for await (const event of stream) {
          if (event.type === "content_block_delta") {
            const delta = event.delta;
            if ("text" in delta) {
              fullContent += delta.text;
              reply.raw.write(
                `event: delta\ndata: ${JSON.stringify({ content: delta.text })}\n\n`
              );
            }
          }
        }

        // ── 7. Save assistant message ──
        const finalMessage = await stream.finalMessage();
        const tokenCount =
          (finalMessage.usage?.output_tokens ?? 0);

        const [assistantMessage] = await fastify.db
          .insert(messages)
          .values({
            sessionId,
            role: "assistant",
            content: fullContent,
            tokenCount,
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
