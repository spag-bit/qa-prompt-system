/**
 * Jira adapter — supports Jira Cloud (REST API v3).
 *
 * Auth modes (set via extraConfig.authType):
 *   - "basic"  (default) — Basic auth with email + API token (Jira Cloud)
 *   - "bearer"           — Personal Access Token (Jira Server / Data Center)
 *
 * Capabilities: list_projects, search_issues, create_issue.
 */

import { BaseIntegration } from "./base.js";
import type { IntegrationProvider } from "../constants.js";
import type { TestConnectionResult, SyncResult, IntegrationAction } from "./types.js";
import { ValidationError } from "../errors.js";

interface JiraExtraConfig {
  email?: string;
  authType?: "basic" | "bearer";
}

interface JiraProject {
  id: string;
  key: string;
  name: string;
}

interface JiraCreatedIssue {
  id: string;
  key: string;
  self: string;
}

export class JiraIntegration extends BaseIntegration {
  readonly provider: IntegrationProvider = "jira";

  private get extra(): JiraExtraConfig {
    return (this.creds.extraConfig ?? {}) as JiraExtraConfig;
  }

  protected authHeaders(): Record<string, string> {
    const authType = this.extra.authType ?? "basic";

    if (authType === "bearer") {
      return { Authorization: `Bearer ${this.creds.authToken}` };
    }

    const email = this.extra.email;
    if (!email) {
      throw new ValidationError(
        "Jira basic auth requires an 'email' value in extraConfig"
      );
    }
    const encoded = Buffer.from(`${email}:${this.creds.authToken}`).toString("base64");
    return { Authorization: `Basic ${encoded}` };
  }

  async testConnection(): Promise<TestConnectionResult> {
    const me = await this.request<{
      displayName?: string;
      emailAddress?: string;
      accountId?: string;
    }>("/rest/api/3/myself");

    return {
      ok: true,
      message: `Connected as ${me.displayName ?? me.emailAddress ?? "unknown user"}`,
      details: { accountId: me.accountId, displayName: me.displayName },
    };
  }

  async listProjects(): Promise<JiraProject[]> {
    const res = await this.request<{ values?: JiraProject[] }>(
      "/rest/api/3/project/search",
      { query: { maxResults: 50 } }
    );
    return res.values ?? [];
  }

  async searchIssues(jql: string, maxResults = 25): Promise<unknown[]> {
    const res = await this.request<{ issues?: unknown[] }>("/rest/api/3/search", {
      query: { jql, maxResults },
    });
    return res.issues ?? [];
  }

  async createIssue(params: {
    projectKey?: string;
    summary: string;
    description?: string;
    issueType?: string;
  }): Promise<JiraCreatedIssue> {
    const projectKey = params.projectKey ?? this.creds.projectKey ?? undefined;
    if (!projectKey) {
      throw new ValidationError("createIssue requires 'projectKey' (none configured)");
    }
    if (!params.summary) {
      throw new ValidationError("createIssue requires 'summary'");
    }

    const fields: Record<string, unknown> = {
      project: { key: projectKey },
      summary: params.summary,
      issuetype: { name: params.issueType ?? "Task" },
    };
    if (params.description) {
      fields.description = this.toADF(params.description);
    }

    return this.request<JiraCreatedIssue>("/rest/api/3/issue", {
      method: "POST",
      body: { fields },
    });
  }

  async sync(): Promise<SyncResult> {
    const projectKey = this.creds.projectKey;
    const jql = projectKey
      ? `project = "${projectKey}" ORDER BY updated DESC`
      : "ORDER BY updated DESC";
    const issues = await this.searchIssues(jql, 50);
    return {
      itemsSynced: issues.length,
      summary: `Fetched ${issues.length} recent issue(s)${projectKey ? ` from ${projectKey}` : ""}`,
    };
  }

  actions(): Record<string, IntegrationAction> {
    return {
      list_projects: async () => this.listProjects(),
      search_issues: async (p) =>
        this.searchIssues(
          String(p.jql ?? "ORDER BY updated DESC"),
          Number(p.maxResults ?? 25)
        ),
      create_issue: async (p) =>
        this.createIssue({
          projectKey: p.projectKey as string | undefined,
          summary: String(p.summary ?? ""),
          description: p.description as string | undefined,
          issueType: p.issueType as string | undefined,
        }),
    };
  }

  /**
   * Wrap plain text in Atlassian Document Format — Jira Cloud v3 requires ADF
   * for the issue description field rather than a plain string.
   */
  private toADF(text: string): Record<string, unknown> {
    return {
      type: "doc",
      version: 1,
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    };
  }
}
