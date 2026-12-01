"use client";

/**
 * Chat session page — streaming conversation with the session's AI provider.
 *
 * Features:
 *   - Session header with role/workflow info
 *   - Message list with markdown rendering
 *   - Live streaming display with typing indicator
 *   - Input box with Ctrl+Enter send
 *   - Auto-scroll to latest message
 *   - Stop/abort streaming
 */

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import {
  ArrowLeft,
  Send,
  Square,
  User,
  Bot,
  Loader2,
  Copy,
  Check,
  Info,
} from "lucide-react";
import { useChat } from "@/hooks/use-chat";
import { useChatStore } from "@/stores/chat-store";
import { useApi } from "@/hooks/use-api";
import { ROLES, WORKFLOWS } from "@/lib/constants";
import { AI_PROVIDER_OPTIONS } from "@/lib/ai-providers";
import type { Session, Message } from "@/types/domain";

export default function ChatSessionPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.id as string;

  // ── State ──
  const [input, setInput] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ── Store ──
  const {
    messages: chatMessages,
    isStreaming,
    streamingContent,
    setSession,
    setMessages,
  } = useChatStore();

  // ── Hooks ──
  const { sendMessage, abort } = useChat(sessionId);

  // ── Load session details ──
  const { data: sessionData } = useApi<{ data: Session }>(
    `sessions/${sessionId}`,
    [sessionId]
  );
  const session = sessionData?.data;

  // ── Load existing messages on mount ──
  const { data: messagesData } = useApi<{ data: Message[] }>(
    `sessions/${sessionId}/messages?limit=200`,
    [sessionId]
  );

  // Initialize store with session data
  useEffect(() => {
    if (session) {
      setSession(sessionId, session.roleCode, session.workflowCode);
    }
  }, [session, sessionId, setSession]);

  // Load messages into store
  useEffect(() => {
    if (messagesData?.data) {
      setMessages(messagesData.data);
    }
  }, [messagesData, setMessages]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, streamingContent]);

  // Auto-resize textarea
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInput(e.target.value);
      const el = e.target;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    },
    []
  );

  // Send message handler
  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;

    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    await sendMessage(trimmed);
  }, [input, isStreaming, sendMessage]);

  // Keyboard shortcut: Ctrl+Enter or Cmd+Enter to send
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // Derive display info
  const roleName = session ? ROLES[session.roleCode]?.name ?? session.roleCode : "";
  const workflowName = session
    ? WORKFLOWS[session.workflowCode] ?? session.workflowCode
    : "";

  return (
    <div className="flex h-full flex-col">
      {/* ── Header ── */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <button
          onClick={() => router.push("/sessions")}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          title="Back to sessions"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-foreground">
            {session?.title ?? "Loading..."}
          </h1>
          <p className="truncate text-xs text-muted-foreground">
            {roleName} &middot; {workflowName} &middot;{" "}
            {AI_PROVIDER_OPTIONS.find((provider) => provider.id === session?.aiProvider)?.label ?? session?.aiProvider}
            {" / "}{session?.aiModel}
          </p>
        </div>

        <button
          onClick={() => setShowInfo(!showInfo)}
          className={`rounded-md p-1.5 transition-colors ${
            showInfo
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
          title="Session info"
        >
          <Info className="h-4 w-4" />
        </button>
      </div>

      {/* ── Info panel (collapsible) ── */}
      {showInfo && session && (
        <div className="border-b border-border bg-muted/30 px-4 py-3">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground">Role:</span>{" "}
              <span className="font-medium text-foreground">{roleName}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Workflow:</span>{" "}
              <span className="font-medium text-foreground">{workflowName}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Status:</span>{" "}
              <span className="font-medium text-foreground">{session.status}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Messages:</span>{" "}
              <span className="font-medium text-foreground">{chatMessages.length}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {chatMessages.length === 0 && !isStreaming && (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <Bot className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm text-muted-foreground">
                Start the conversation by sending a message.
              </p>
              <p className="mt-1 text-xs text-muted-foreground/60">
                {AI_PROVIDER_OPTIONS.find((provider) => provider.id === session?.aiProvider)?.label ?? session?.aiProvider}
                {" is configured as "}<strong>{roleName}</strong> following the{" "}
                <strong>{workflowName}</strong> workflow.
              </p>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-3xl space-y-4">
          {chatMessages.map((msg) => (
            <ChatBubble key={msg.id} message={msg} />
          ))}

          {/* Streaming response */}
          {isStreaming && (
            <div className="flex gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <Bot className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1 rounded-lg bg-muted/50 px-4 py-3">
                {streamingContent ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown>{streamingContent}</ReactMarkdown>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Thinking...</span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* ── Input ── */}
      <div className="border-t border-border bg-background px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Type your message... (Ctrl+Enter to send)"
            rows={1}
            disabled={isStreaming}
            className="flex-1 resize-none rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
          />

          {isStreaming ? (
            <button
              onClick={abort}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90"
              title="Stop generating"
            >
              <Square className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
              title="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Single chat message bubble with copy support. */
function ChatBubble({ message }: { message: Message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`group flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          isUser ? "bg-foreground/10" : "bg-primary/10"
        }`}
      >
        {isUser ? (
          <User className="h-4 w-4 text-foreground/60" />
        ) : (
          <Bot className="h-4 w-4 text-primary" />
        )}
      </div>

      <div
        className={`relative min-w-0 max-w-[85%] rounded-lg px-4 py-3 ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-muted/50 text-foreground"
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm">{message.content}</p>
        ) : (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        )}

        {/* Copy button — visible on hover */}
        <button
          onClick={handleCopy}
          className={`absolute -top-2 right-2 rounded-md border border-border bg-background p-1 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 ${
            isUser ? "-left-2 right-auto" : ""
          }`}
          title="Copy message"
        >
          {copied ? (
            <Check className="h-3 w-3 text-green-500" />
          ) : (
            <Copy className="h-3 w-3 text-muted-foreground" />
          )}
        </button>
      </div>
    </div>
  );
}
