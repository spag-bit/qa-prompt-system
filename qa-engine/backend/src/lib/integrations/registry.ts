/**
 * Provider registry — maps a provider id to its adapter implementation.
 */

import type { IntegrationProvider } from "../constants.js";
import { ValidationError } from "../errors.js";
import { BaseIntegration } from "./base.js";
import { JiraIntegration } from "./jira.js";
import { JenkinsIntegration } from "./jenkins.js";
import { GitLabIntegration } from "./gitlab.js";
import { GitHubIntegration } from "./github.js";
import type { IntegrationCredentials } from "./types.js";

/** Providers with a working adapter. */
export const IMPLEMENTED_PROVIDERS: readonly IntegrationProvider[] = [
  "jira",
  "jenkins",
  "gitlab",
  "github",
];

/** Whether a provider has a usable adapter. */
export function isProviderImplemented(provider: IntegrationProvider): boolean {
  return IMPLEMENTED_PROVIDERS.includes(provider);
}

/** Instantiate the adapter for a provider, or throw if not yet implemented. */
export function createIntegration(
  provider: IntegrationProvider,
  creds: IntegrationCredentials
): BaseIntegration {
  switch (provider) {
    case "jira":
      return new JiraIntegration(creds);
    case "jenkins":
      return new JenkinsIntegration(creds);
    case "gitlab":
      return new GitLabIntegration(creds);
    case "github":
      return new GitHubIntegration(creds);
    default:
      throw new ValidationError(`Unknown provider '${provider}'`);
  }
}
