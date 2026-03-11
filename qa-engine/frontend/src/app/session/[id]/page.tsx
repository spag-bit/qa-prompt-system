"use client";

/**
 * Active chat session page — streaming chat with Claude.
 *
 * Phase 1: Placeholder.
 * Phase 4: Full implementation with streaming SSE, markdown rendering, SRC panel.
 */

import { useParams } from "next/navigation";

export default function ChatSessionPage() {
  const params = useParams();
  const sessionId = params.id as string;

  return (
    <div className="flex h-full flex-col items-center justify-center">
      <div className="text-center">
        <h2 className="text-lg font-semibold text-foreground">Chat Session</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Session: {sessionId}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          Streaming chat will be implemented in Phase 4.
        </p>
      </div>
    </div>
  );
}
