/**
 * Chat session state store — manages active session, messages, and streaming state.
 */

import { create } from "zustand";
import type { Message } from "@/types/domain";

interface ChatState {
  /** Active session ID. */
  sessionId: string | null;
  /** Active role code. */
  roleCode: string | null;
  /** Active workflow code. */
  workflowCode: string | null;
  /** Messages in current session. */
  messages: Message[];
  /** Whether a response is currently streaming. */
  isStreaming: boolean;
  /** Current streaming partial content. */
  streamingContent: string;
  /** Set active session. */
  setSession: (sessionId: string, roleCode: string, workflowCode: string) => void;
  /** Clear active session. */
  clearSession: () => void;
  /** Add a message. */
  addMessage: (message: Message) => void;
  /** Set all messages (e.g., when loading session history). */
  setMessages: (messages: Message[]) => void;
  /** Start streaming. */
  startStreaming: () => void;
  /** Append to streaming content. */
  appendStreamingContent: (delta: string) => void;
  /** Finish streaming — converts streaming content to a message. */
  finishStreaming: (message: Message) => void;
}

export const useChatStore = create<ChatState>()((set) => ({
  sessionId: null,
  roleCode: null,
  workflowCode: null,
  messages: [],
  isStreaming: false,
  streamingContent: "",

  setSession: (sessionId, roleCode, workflowCode) =>
    set({ sessionId, roleCode, workflowCode, messages: [] }),

  clearSession: () =>
    set({
      sessionId: null,
      roleCode: null,
      workflowCode: null,
      messages: [],
      isStreaming: false,
      streamingContent: "",
    }),

  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),

  setMessages: (messages) =>
    set({ messages }),

  startStreaming: () =>
    set({ isStreaming: true, streamingContent: "" }),

  appendStreamingContent: (delta) =>
    set((state) => ({ streamingContent: state.streamingContent + delta })),

  finishStreaming: (message) =>
    set((state) => ({
      isStreaming: false,
      streamingContent: "",
      messages: [...state.messages, message],
    })),
}));
