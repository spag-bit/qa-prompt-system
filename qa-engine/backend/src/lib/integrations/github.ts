/**
 * GitHub adapter — supports GitHub.com (and Enterprise via baseUrl) REST API.
 *
 * Auth: Bearer token (PAT / fine-grained token) with the GitHub API version
 * header. Configure baseUrl as https://api.github.com (or the Enterprise API
 * root). Repo-scoped actions accept owner/repo params or a projectKey of the
 * form "owner/repo".
 *
 * Capabilities: list_repos, actions_runs, pull_requests.
 */

import { BaseIntegration } from "./base.js";
import type { IntegrationProvider } from "../constants.js";
import type { TestConnectionResult, SyncResult, IntegrationAction } from "./types.js";
import { ValidationError } from "../errors.js";

interface GitHubRepo {
  full_name: string;
  name: string;
  private: boolean;
}

export class GitHubIntegration extends BaseIntegration {
  readonly provider: IntegrationProvider = "github";

  protected authHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.creds.authToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
  }

  async testConnection(): Promise<TestConnectionResult> {
    const user = await this.request<{ login?: string; id?: number }>("/user");
    return {
      ok: true,
      message: `Connected as ${user.login ?? "unknown user"}`,
      details: { id: user.id, login: user.login },
    };
  }

  async listRepos(): Promise<GitHubRepo[]> {
    return this.request<GitHubRepo[]>("/user/repos", {
      query: { per_page: 50, sort: "updated" },
    });
  }

  async actionsRuns(owner: string, repo: string): Promise<unknown> {
    return this.request(`/repos/${owner}/${repo}/actions/runs`, {
      query: { per_page: 20 },
    });
  }

  async pullRequests(owner: string, repo: string, state = "open"): Promise<unknown[]> {
    return this.request<unknown[]>(`/repos/${owner}/${repo}/pulls`, {
      query: { state, per_page: 20 },
    });
  }

  async sync(): Promise<SyncResult> {
    const repos = await this.listRepos();
    return {
      itemsSynced: repos.length,
      summary: `Discovered ${repos.length} GitHub repo(s)`,
    };
  }

  actions(): Record<string, IntegrationAction> {
    return {
      list_repos: async () => this.listRepos(),
      actions_runs: async (p) => {
        const { owner, repo } = this.resolveRepo(p);
        return this.actionsRuns(owner, repo);
      },
      pull_requests: async (p) => {
        const { owner, repo } = this.resolveRepo(p);
        return this.pullRequests(owner, repo, String(p.state ?? "open"));
      },
    };
  }

  /** Resolve owner/repo from params or a configured "owner/repo" projectKey. */
  private resolveRepo(p: Record<string, unknown>): { owner: string; repo: string } {
    let owner = p.owner as string | undefined;
    let repo = p.repo as string | undefined;

    if ((!owner || !repo) && this.creds.projectKey) {
      const [pkOwner, pkRepo] = this.creds.projectKey.split("/");
      owner = owner || pkOwner;
      repo = repo || pkRepo;
    }

    if (!owner || !repo) {
      throw new ValidationError(
        "GitHub action requires 'owner' and 'repo' (or a projectKey of 'owner/repo')"
      );
    }
    return { owner, repo };
  }
}
