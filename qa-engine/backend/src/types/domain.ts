/**
 * Domain types — represent core business entities.
 *
 * These types mirror the database schema but are used in service/route layers
 * for type safety outside of Drizzle's ORM context.
 */

import type { ModuleCategory, SessionStatus, MessageRole, IntegrationProvider, IntegrationStatus } from "../lib/constants.js";
import type { AiProvider } from "../lib/ai-providers.js";

/** A module record (persona, workflow, rule, etc.). */
export interface Module {
  id: string;
  category: ModuleCategory;
  slug: string;
  name: string;
  content: string;
  filePath: string;
  version: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** A version snapshot of a module. */
export interface ModuleVersion {
  id: string;
  moduleId: string;
  version: number;
  content: string;
  changeSummary: string | null;
  createdAt: Date;
}

/** A chat session. */
export interface Session {
  id: string;
  title: string;
  roleCode: string;
  workflowCode: string;
  systemPrompt: string;
  aiProvider: AiProvider;
  aiModel: string;
  status: SessionStatus;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

/** A chat message within a session. */
export interface Message {
  id: string;
  sessionId: string;
  role: MessageRole;
  content: string;
  tokenCount: number | null;
  createdAt: Date;
}

/** An assembled prompt (cached). */
export interface AssembledPrompt {
  id: string;
  roleCode: string;
  workflowCode: string;
  content: string;
  contentHash: string;
  tokenEstimate: number | null;
  createdAt: Date;
}

/** An app setting. */
export interface Setting {
  id: string;
  key: string;
  value: string;
  isEncrypted: boolean;
  updatedAt: Date;
}

/** An external integration configuration. */
export interface IntegrationConfig {
  id: string;
  provider: IntegrationProvider;
  name: string;
  baseUrl: string;
  authToken: string;
  projectKey: string | null;
  extraConfig: Record<string, unknown>;
  isActive: boolean;
  lastSyncedAt: Date | null;
  status: IntegrationStatus;
  createdAt: Date;
  updatedAt: Date;
}
