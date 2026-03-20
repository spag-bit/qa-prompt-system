"use client";

/**
 * Chat hook — sends user messages and consumes SSE streaming responses.
 *
 * Uses fetch + ReadableStream (not EventSource) because we need POST requests.
 *
 * SSE events consumed:
 *   user_message → { message: Message }
 *   delta        → { content: string }
 *   done         → { message: Message }
 *   error        → { error: string }
 */

import { useCallback, useRef } from "react";
import { useChatStore } from "@/stores/chat-store";
import type { Message } from "@/types/domain";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

interface UseChatReturn {
  sendMessage: (content: string) => Promise<void>;
  abort: () => void;
}

export function useChat(sessionId: string): UseChatReturn {
  const abortRef = useRef<AbortController | null>(null);

  const {
    addMessage,
    startStreaming,
    appendStreamingContent,
    finishStreaming,
    isStreaming,
  } = useChatStore();

  const sendMessage = useCallback(
    async (content: string) => {
      if (isStreaming) return;

      const controller = new AbortController();
      abortRef.current = controller;

      startStreaming();

      try {
        const response = await fetch(`${API_BASE}/api/chat/${sessionId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorBody = await response.json().catch(() => null);
          const msg = errorBody?.error?.message ?? `HTTP ${response.status}`;
          throw new Error(msg);
        }

        if (!response.body) {
          throw new Error("No response body");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Parse SSE events from buffer
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? ""; // Keep incomplete line in buffer

          let currentEvent = "";

          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEvent = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              const data = line.slice(6);

              try {
                const parsed = JSON.parse(data);

                switch (currentEvent) {
                  case "user_message":
                    addMessage(parsed.message as Message);
                    break;

                  case "delta":
                    appendStreamingContent(parsed.content as string);
                    break;

                  case "done":
                    finishStreaming(parsed.message as Message);
                    break;

                  case "error":
                    // Stop streaming and surface the error
                    finishStreaming({
                      id: crypto.randomUUID(),
                      sessionId,
                      role: "assistant",
                      content: `**Error:** ${parsed.error}`,
                      tokenCount: null,
                      createdAt: new Date().toISOString(),
                    });
                    break;
                }
              } catch {
                // Skip malformed JSON lines
              }

              currentEvent = "";
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          // User cancelled — stop streaming gracefully
          finishStreaming({
            id: crypto.randomUUID(),
            sessionId,
            role: "assistant",
            content: useChatStore.getState().streamingContent || "*[Response cancelled]*",
            tokenCount: null,
            createdAt: new Date().toISOString(),
          });
        } else {
          finishStreaming({
            id: crypto.randomUUID(),
            sessionId,
            role: "assistant",
            content: `**Error:** ${(err as Error).message}`,
            tokenCount: null,
            createdAt: new Date().toISOString(),
          });
        }
      } finally {
        abortRef.current = null;
      }
    },
    [sessionId, isStreaming, startStreaming, appendStreamingContent, finishStreaming, addMessage]
  );

  const abort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { sendMessage, abort };
}
