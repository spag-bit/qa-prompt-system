/**
 * Frontend domain types — mirrors backend API response shapes.
 */

import type { AiProvider } from "@/lib/ai-providers";

export interface Module {
  id: string;
  category: string;
  slug: string;
  name: string;
  content: string;
  filePath: string;
  version: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ModuleVersion {
  id: string;
  moduleId: string;
  version: number;
  content: string;
  changeSummary: string | null;
  createdAt: string;
}

export interface Session {
  id: string;
  title: string;
  roleCode: string;
  workflowCode: string;
  aiProvider: AiProvider;
  aiModel: string;
  status: "active" | "archived";
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  tokenCount: number | null;
  createdAt: string;
}

export interface AssemblyResult {
  content: string;
  tokenEstimate: number;
  hash: string;
}

export interface IntegrationConfig {
  id: string;
  provider: "jira" | "jenkins" | "gitlab" | "github";
  name: string;
  baseUrl: string;
  projectKey: string | null;
  extraConfig?: Record<string, unknown>;
  isActive: boolean;
  lastSyncedAt: string | null;
  status: "connected" | "disconnected" | "error";
  hasToken?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Supported provider + whether its adapter is implemented. */
export interface ProviderInfo {
  provider: "jira" | "jenkins" | "gitlab" | "github";
  implemented: boolean;
}

/** Result of a connection-health check. */
export interface TestConnectionResult {
  ok: boolean;
  message: string;
  details?: Record<string, unknown>;
}

/** Result of a sync run. */
export interface SyncResult {
  itemsSynced: number;
  summary: string;
  details?: Record<string, unknown>;
}

/** A row from the integration sync audit log. */
export interface SyncLogEntry {
  id: string;
  integrationId: string;
  action: string;
  status: "success" | "error";
  details: unknown;
  createdAt: string;
}
