"use client";

/**
 * Integrations hub page — provider grid with connection status.
 *
 * Phase 1: Placeholder with provider cards.
 * Phase 6: Full implementation with connection forms, test connection, provider panels.
 */

const PROVIDERS = [
  {
    id: "jira",
    name: "Jira",
    description: "Issue tracking, story management, defect creation",
    status: "disconnected" as const,
  },
  {
    id: "jenkins",
    name: "Jenkins",
    description: "Build status, test results, pipeline triggers",
    status: "disconnected" as const,
  },
  {
    id: "gitlab",
    name: "GitLab",
    description: "Pipeline status, merge requests, project info",
    status: "disconnected" as const,
  },
  {
    id: "github",
    name: "GitHub",
    description: "Pull requests, Actions workflows, repo management",
    status: "disconnected" as const,
  },
];

export default function IntegrationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Integrations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect external tools to enhance your QA workflow.
        </p>
      </div>

      {/* Provider grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {PROVIDERS.map((provider) => (
          <div
            key={provider.id}
            className="rounded-xl border border-border bg-card p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-medium text-card-foreground">
                  {provider.name}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {provider.description}
                </p>
              </div>
              <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {provider.status}
              </span>
            </div>
            <button
              disabled
              className="mt-4 w-full rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              Connect
            </button>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Integration connections will be available in Phase 6.
      </p>
    </div>
  );
}
