/**
 * Shared types for the external-integration layer.
 *
 * Every provider adapter (Jira, Jenkins, GitLab, GitHub) is constructed from
 * decrypted credentials and exposes a small, uniform surface:
 *   - testConnection() — verify the credentials reach the provider
 *   - sync()           — pull provider data into the engine
 *   - actions()        — named, provider-specific capabilities
 */

import type { IntegrationProvider } from "../constants.js";

/** Decrypted connection credentials passed to an adapter at construction. */
export interface IntegrationCredentials {
  /** Provider base URL, e.g. https://acme.atlassian.net. */
  baseUrl: string;
  /** Decrypted API token / PAT. Never persisted in plaintext. */
  authToken: string;
  /** Optional default project/repo key. */
  projectKey?: string | null;
  /** Provider-specific extras (e.g. Jira email, auth type). */
  extraConfig?: Record<string, unknown>;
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

/** A named provider capability invoked with a free-form params object. */
export type IntegrationAction = (params: Record<string, unknown>) => Promise<unknown>;

/** Options for the shared HTTP request helper. */
export interface HttpRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

export type { IntegrationProvider };
