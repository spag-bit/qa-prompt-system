/**
 * Application-wide constants.
 * No magic strings — all extracted here.
 */

/** Default pagination limit for list endpoints. */
export const DEFAULT_PAGE_LIMIT = 50;

/** Maximum pagination limit. */
export const MAX_PAGE_LIMIT = 200;

/** Supported module categories. */
export const MODULE_CATEGORIES = [
  "persona",
  "workflow",
  "rule",
  "context",
  "response",
  "integration",
  "scenario",
] as const;

export type ModuleCategory = (typeof MODULE_CATEGORIES)[number];

/** Supported session statuses. */
export const SESSION_STATUSES = ["active", "archived"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Supported message roles. */
export const MESSAGE_ROLES = ["user", "assistant"] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

/** Supported integration providers. */
export const INTEGRATION_PROVIDERS = ["jira", "jenkins", "gitlab", "github"] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

/** Supported integration connection statuses. */
export const INTEGRATION_STATUSES = ["connected", "disconnected", "error"] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];

/** Supported export artifact types. */
export const EXPORT_ARTIFACT_TYPES = [
  "test_cases",
  "traceability",
  "sessions",
  "reviews",
  "modules",
  "full_report",
] as const;
export type ExportArtifactType = (typeof EXPORT_ARTIFACT_TYPES)[number];

/** AES-256-GCM parameters. */
export const ENCRYPTION = {
  ALGORITHM: "aes-256-gcm",
  IV_LENGTH: 16,
  TAG_LENGTH: 16,
  KEY_LENGTH: 32,
} as const;
