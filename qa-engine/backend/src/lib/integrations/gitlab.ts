/**
 * GitLab adapter — supports GitLab (SaaS or self-managed) REST API v4.
 *
 * Auth: PRIVATE-TOKEN header with a personal/project access token.
 * Project-scoped actions accept a numeric id or a URL-encoded path; they fall
 * back to the configured projectKey.
 *
 * Capabilities: list_projects, pipelines, merge_requests.
 */

import { BaseIntegration } from "./base.js";
import type { IntegrationProvider } from "../constants.js";
import type { TestConnectionResult, SyncResult, IntegrationAction } from "./types.js";
import { ValidationError } from "../errors.js";

interface GitLabProject {
  id: number;
  name: string;
  path_with_namespace: string;
}

export class GitLabIntegration extends BaseIntegration {
  readonly provider: IntegrationProvider = "gitlab";

  protected authHeaders(): Record<string, string> {
    return { "PRIVATE-TOKEN": this.creds.authToken };
  }

  async testConnection(): Promise<TestConnectionResult> {
    const user = await this.request<{ username?: string; name?: string; id?: number }>(
      "/api/v4/user"
    );
    return {
      ok: true,
      message: `Connected as ${user.username ?? user.name ?? "unknown user"}`,
      details: { id: user.id, username: user.username },
    };
  }

  async listProjects(): Promise<GitLabProject[]> {
    return this.request<GitLabProject[]>("/api/v4/projects", {
      query: { membership: true, per_page: 50, order_by: "last_activity_at" },
    });
  }

  async pipelines(projectId: string | number): Promise<unknown[]> {
    return this.request<unknown[]>(
      `/api/v4/projects/${encodeURIComponent(String(projectId))}/pipelines`,
      { query: { per_page: 20 } }
    );
  }

  async mergeRequests(projectId: string | number, state = "opened"): Promise<unknown[]> {
    return this.request<unknown[]>(
      `/api/v4/projects/${encodeURIComponent(String(projectId))}/merge_requests`,
      { query: { state, per_page: 20 } }
    );
  }

  async sync(): Promise<SyncResult> {
    const projects = await this.listProjects();
    return {
      itemsSynced: projects.length,
      summary: `Discovered ${projects.length} GitLab project(s)`,
    };
  }

  actions(): Record<string, IntegrationAction> {
    return {
      list_projects: async () => this.listProjects(),
      pipelines: async (p) => this.pipelines(this.resolveProjectId(p.projectId)),
      merge_requests: async (p) =>
        this.mergeRequests(this.resolveProjectId(p.projectId), String(p.state ?? "opened")),
    };
  }

  /** Resolve a project id from params, falling back to the configured projectKey. */
  private resolveProjectId(raw: unknown): string | number {
    const value = raw ?? this.creds.projectKey;
    if (value === undefined || value === null || value === "") {
      throw new ValidationError(
        "GitLab action requires 'projectId' (or a configured projectKey)"
      );
    }
    return value as string | number;
  }
}
