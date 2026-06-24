/**
 * Provider metadata — drives the connection form fields and the provider
 * detail page action runner. Mirrors the backend adapters' auth requirements
 * and capabilities (lib/integrations/*.ts).
 */

export type ProviderId = "jira" | "jenkins" | "gitlab" | "github";

/** An extra credential field stored in extraConfig (e.g. Jira email). */
export interface ProviderExtraField {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  type?: "text" | "password";
  help?: string;
}

/** A parameter for a provider action. */
export interface ActionParam {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
}

/** A named provider capability exposed on the detail page. */
export interface ProviderAction {
  action: string;
  label: string;
  params?: ActionParam[];
}

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  description: string;
  baseUrlPlaceholder: string;
  tokenLabel: string;
  tokenHelp?: string;
  projectKeyLabel?: string;
  projectKeyPlaceholder?: string;
  extraFields: ProviderExtraField[];
  actions: ProviderAction[];
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  jira: {
    id: "jira",
    name: "Jira",
    description: "Issue tracking, story management, defect creation",
    baseUrlPlaceholder: "https://your-domain.atlassian.net",
    tokenLabel: "API token",
    tokenHelp: "Jira Cloud: create an API token at id.atlassian.com. Server/DC: use a PAT.",
    projectKeyLabel: "Default project key",
    projectKeyPlaceholder: "QA",
    extraFields: [
      {
        key: "email",
        label: "Account email",
        placeholder: "you@company.com",
        required: true,
        help: "Required for Jira Cloud basic auth. Leave blank only for Bearer/PAT auth.",
      },
    ],
    actions: [
      { action: "list_projects", label: "List projects" },
      {
        action: "search_issues",
        label: "Search issues",
        params: [{ key: "jql", label: "JQL", placeholder: "project = QA ORDER BY updated DESC" }],
      },
      {
        action: "create_issue",
        label: "Create issue",
        params: [
          { key: "projectKey", label: "Project key", placeholder: "QA" },
          { key: "summary", label: "Summary", placeholder: "Issue summary", required: true },
          { key: "description", label: "Description", placeholder: "Optional description" },
          { key: "issueType", label: "Issue type", placeholder: "Task" },
        ],
      },
    ],
  },

  jenkins: {
    id: "jenkins",
    name: "Jenkins",
    description: "Build status, test results, pipeline triggers",
    baseUrlPlaceholder: "https://ci.your-company.com",
    tokenLabel: "API token",
    tokenHelp: "Generate under User → Configure → API Token.",
    extraFields: [
      {
        key: "username",
        label: "Username",
        placeholder: "jenkins-user",
        required: true,
        help: "Paired with the API token for Basic auth.",
      },
    ],
    actions: [
      { action: "list_jobs", label: "List jobs" },
      {
        action: "build_history",
        label: "Build history",
        params: [{ key: "job", label: "Job name", placeholder: "my-pipeline", required: true }],
      },
      {
        action: "trigger_build",
        label: "Trigger build",
        params: [{ key: "job", label: "Job name", placeholder: "my-pipeline", required: true }],
      },
      {
        action: "test_results",
        label: "Test results",
        params: [
          { key: "job", label: "Job name", placeholder: "my-pipeline", required: true },
          { key: "build", label: "Build", placeholder: "lastBuild" },
        ],
      },
    ],
  },

  gitlab: {
    id: "gitlab",
    name: "GitLab",
    description: "Pipeline status, merge requests, project info",
    baseUrlPlaceholder: "https://gitlab.com",
    tokenLabel: "Access token",
    tokenHelp: "Personal or project access token with api scope (sent as PRIVATE-TOKEN).",
    projectKeyLabel: "Default project id / path",
    projectKeyPlaceholder: "group/project or 12345",
    extraFields: [],
    actions: [
      { action: "list_projects", label: "List projects" },
      {
        action: "pipelines",
        label: "Pipelines",
        params: [{ key: "projectId", label: "Project id / path", placeholder: "group/project" }],
      },
      {
        action: "merge_requests",
        label: "Merge requests",
        params: [
          { key: "projectId", label: "Project id / path", placeholder: "group/project" },
          { key: "state", label: "State", placeholder: "opened" },
        ],
      },
    ],
  },

  github: {
    id: "github",
    name: "GitHub",
    description: "Pull requests, Actions workflows, repo management",
    baseUrlPlaceholder: "https://api.github.com",
    tokenLabel: "Personal access token",
    tokenHelp: "Fine-grained or classic PAT with repo scope.",
    projectKeyLabel: "Default repository",
    projectKeyPlaceholder: "owner/repo",
    extraFields: [],
    actions: [
      { action: "list_repos", label: "List repos" },
      {
        action: "actions_runs",
        label: "Actions runs",
        params: [
          { key: "owner", label: "Owner", placeholder: "owner" },
          { key: "repo", label: "Repo", placeholder: "repo" },
        ],
      },
      {
        action: "pull_requests",
        label: "Pull requests",
        params: [
          { key: "owner", label: "Owner", placeholder: "owner" },
          { key: "repo", label: "Repo", placeholder: "repo" },
          { key: "state", label: "State", placeholder: "open" },
        ],
      },
    ],
  },
};

export const PROVIDER_LIST: ProviderMeta[] = Object.values(PROVIDERS);

/** Tailwind token classes for a connection status badge. */
export function statusBadgeClass(status: string): string {
  switch (status) {
    case "connected":
      return "bg-success/10 text-success";
    case "error":
      return "bg-destructive/10 text-destructive";
    default:
      return "bg-muted text-muted-foreground";
  }
}
