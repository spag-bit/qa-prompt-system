/**
 * Jenkins adapter — supports a Jenkins controller via its JSON API.
 *
 * Auth: Basic auth with a username (extraConfig.username) + API token.
 * POST actions (trigger build) fetch a CSRF crumb first when one is required;
 * the call still works when CSRF protection is disabled.
 *
 * Capabilities: list_jobs, build_history, trigger_build, test_results.
 */

import { BaseIntegration } from "./base.js";
import type { IntegrationProvider } from "../constants.js";
import type { TestConnectionResult, SyncResult, IntegrationAction } from "./types.js";
import { ValidationError } from "../errors.js";

interface JenkinsExtraConfig {
  username?: string;
}

interface JenkinsJob {
  name: string;
  url?: string;
  color?: string;
}

export class JenkinsIntegration extends BaseIntegration {
  readonly provider: IntegrationProvider = "jenkins";

  private get extra(): JenkinsExtraConfig {
    return (this.creds.extraConfig ?? {}) as JenkinsExtraConfig;
  }

  protected authHeaders(): Record<string, string> {
    const username = this.extra.username;
    if (!username) {
      throw new ValidationError("Jenkins auth requires a 'username' value in extraConfig");
    }
    const encoded = Buffer.from(`${username}:${this.creds.authToken}`).toString("base64");
    return { Authorization: `Basic ${encoded}` };
  }

  async testConnection(): Promise<TestConnectionResult> {
    const info = await this.request<{ nodeName?: string; jobs?: unknown[] }>("/api/json", {
      query: { tree: "nodeName,jobs[name]" },
    });
    const jobCount = info.jobs?.length ?? 0;
    return {
      ok: true,
      message: `Connected to Jenkins (${jobCount} job(s) visible)`,
      details: { nodeName: info.nodeName, jobCount },
    };
  }

  async listJobs(): Promise<JenkinsJob[]> {
    const res = await this.request<{ jobs?: JenkinsJob[] }>("/api/json", {
      query: { tree: "jobs[name,url,color]" },
    });
    return res.jobs ?? [];
  }

  async buildHistory(job: string): Promise<unknown[]> {
    this.requireJob(job);
    const res = await this.request<{ builds?: unknown[] }>(
      `/job/${encodeURIComponent(job)}/api/json`,
      { query: { tree: "builds[number,result,timestamp,duration,url]" } }
    );
    return res.builds ?? [];
  }

  async testResults(job: string, build: string | number): Promise<unknown> {
    this.requireJob(job);
    return this.request(`/job/${encodeURIComponent(job)}/${build}/testReport/api/json`);
  }

  async triggerBuild(
    job: string,
    params?: Record<string, string>
  ): Promise<{ triggered: boolean }> {
    this.requireJob(job);
    const crumbHeader = await this.getCrumb();
    const hasParams = Boolean(params && Object.keys(params).length > 0);
    const path = hasParams
      ? `/job/${encodeURIComponent(job)}/buildWithParameters`
      : `/job/${encodeURIComponent(job)}/build`;
    await this.request<void>(path, {
      method: "POST",
      query: hasParams ? params : undefined,
      headers: crumbHeader,
    });
    return { triggered: true };
  }

  async sync(): Promise<SyncResult> {
    const jobs = await this.listJobs();
    return {
      itemsSynced: jobs.length,
      summary: `Discovered ${jobs.length} Jenkins job(s)`,
    };
  }

  actions(): Record<string, IntegrationAction> {
    return {
      list_jobs: async () => this.listJobs(),
      build_history: async (p) => this.buildHistory(String(p.job ?? "")),
      trigger_build: async (p) =>
        this.triggerBuild(String(p.job ?? ""), p.params as Record<string, string> | undefined),
      test_results: async (p) =>
        this.testResults(String(p.job ?? ""), String(p.build ?? "lastBuild")),
    };
  }

  /** Fetch a CSRF crumb if required; tolerant when CSRF protection is disabled. */
  private async getCrumb(): Promise<Record<string, string>> {
    try {
      const crumb = await this.request<{ crumbRequestField?: string; crumb?: string }>(
        "/crumbIssuer/api/json"
      );
      if (crumb.crumbRequestField && crumb.crumb) {
        return { [crumb.crumbRequestField]: crumb.crumb };
      }
    } catch {
      // Crumb issuer unavailable (CSRF disabled) — proceed without a crumb.
    }
    return {};
  }

  private requireJob(job: string): void {
    if (!job) {
      throw new ValidationError("Jenkins action requires a 'job' name");
    }
  }
}
