/**
 * Drizzle ORM schema definitions for all core tables.
 *
 * Tables:
 *   - sessions           Session metadata (role, workflow, prompt)
 *   - messages           Chat messages per session
 *   - modules            Markdown module content (personas, workflows, rules, etc.)
 *   - module_versions    Version history for module edits
 *   - assembled_prompts  Cached assembled prompt output
 *   - settings           App settings (API key, theme, defaults)
 *   - integration_configs     External app connection configs (Jira, Jenkins, etc.)
 *   - integration_sync_log    Sync audit trail
 *   - export_history          Export generation log
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  jsonb,
} from "drizzle-orm/pg-core";
import type { AutomationStep, AutomationStepResult } from "../lib/automation.js";

// ──────────────────────────────────────────────
// Sessions
// ──────────────────────────────────────────────

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 255 }).notNull(),
    roleCode: varchar("role_code", { length: 10 }).notNull(),
    workflowCode: varchar("workflow_code", { length: 15 }).notNull(),
    systemPrompt: text("system_prompt").notNull(),
    aiProvider: varchar("ai_provider", { length: 30 }).notNull().default("anthropic"),
    aiModel: varchar("ai_model", { length: 100 }).notNull().default("claude-sonnet-4-20250514"),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    messageCount: integer("message_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sessions_role").on(table.roleCode),
    index("idx_sessions_created").on(table.createdAt),
  ]
);

// ──────────────────────────────────────────────
// Messages
// ──────────────────────────────────────────────

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 10 }).notNull(),
    content: text("content").notNull(),
    tokenCount: integer("token_count"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_messages_session").on(table.sessionId, table.createdAt),
  ]
);

// ──────────────────────────────────────────────
// Modules
// ──────────────────────────────────────────────

export const modules = pgTable(
  "modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    category: varchar("category", { length: 20 }).notNull(),
    slug: varchar("slug", { length: 50 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    content: text("content").notNull(),
    filePath: varchar("file_path", { length: 255 }).notNull(),
    version: integer("version").notNull().default(1),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_modules_category_slug").on(table.category, table.slug),
    index("idx_modules_category").on(table.category),
  ]
);

// ──────────────────────────────────────────────
// Module Versions
// ──────────────────────────────────────────────

export const moduleVersions = pgTable(
  "module_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => modules.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    content: text("content").notNull(),
    changeSummary: varchar("change_summary", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_versions_module_version").on(table.moduleId, table.version),
    index("idx_versions_module").on(table.moduleId),
  ]
);

// ──────────────────────────────────────────────
// Assembled Prompts
// ──────────────────────────────────────────────

export const assembledPrompts = pgTable(
  "assembled_prompts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roleCode: varchar("role_code", { length: 10 }).notNull(),
    workflowCode: varchar("workflow_code", { length: 15 }).notNull(),
    content: text("content").notNull(),
    contentHash: varchar("content_hash", { length: 64 }).notNull(),
    tokenEstimate: integer("token_estimate"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_assembled_role_workflow").on(table.roleCode, table.workflowCode),
  ]
);

// ──────────────────────────────────────────────
// Settings
// ──────────────────────────────────────────────

export const settings = pgTable("settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: text("value").notNull(),
  isEncrypted: boolean("is_encrypted").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ──────────────────────────────────────────────
// Integration Configs
// ──────────────────────────────────────────────

export const integrationConfigs = pgTable(
  "integration_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: varchar("provider", { length: 20 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    baseUrl: varchar("base_url", { length: 500 }).notNull(),
    authToken: text("auth_token").notNull(),
    projectKey: varchar("project_key", { length: 100 }),
    extraConfig: jsonb("extra_config").notNull().default({}),
    isActive: boolean("is_active").notNull().default(true),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    status: varchar("status", { length: 20 }).notNull().default("disconnected"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_integrations_provider_name").on(table.provider, table.name),
    index("idx_integrations_provider").on(table.provider),
    index("idx_integrations_active").on(table.isActive),
  ]
);

// ──────────────────────────────────────────────
// Integration Sync Log
// ──────────────────────────────────────────────

export const integrationSyncLog = pgTable(
  "integration_sync_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    integrationId: uuid("integration_id")
      .notNull()
      .references(() => integrationConfigs.id, { onDelete: "cascade" }),
    action: varchar("action", { length: 50 }).notNull(),
    status: varchar("status", { length: 20 }).notNull(),
    details: jsonb("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sync_log_integration").on(table.integrationId, table.createdAt),
  ]
);

// ──────────────────────────────────────────────
// Export History
// ──────────────────────────────────────────────

export const exportHistory = pgTable(
  "export_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    artifactType: varchar("artifact_type", { length: 30 }).notNull(),
    filters: jsonb("filters").notNull(),
    rowCount: integer("row_count").notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    fileSize: integer("file_size"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_exports_type").on(table.artifactType, table.createdAt),
  ]
);

// ──────────────────────────────────────────────
// Test Automation
// ──────────────────────────────────────────────

export const testCases = pgTable(
  "test_cases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 200 }).notNull(),
    baseUrl: varchar("base_url", { length: 2048 }).notNull(),
    instructions: text("instructions").notNull(),
    isAutomated: boolean("is_automated").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_test_cases_updated").on(table.updatedAt)]
);

export const automationScripts = pgTable(
  "automation_scripts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    testCaseId: uuid("test_case_id")
      .notNull()
      .references(() => testCases.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 30 }).notNull(),
    model: varchar("model", { length: 100 }).notNull(),
    code: text("code").notNull(),
    steps: jsonb("steps").$type<AutomationStep[]>().notNull(),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    revision: integer("revision").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_automation_scripts_case").on(table.testCaseId, table.createdAt),
  ]
);

export const automationRuns = pgTable(
  "automation_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scriptId: uuid("script_id")
      .notNull()
      .references(() => automationScripts.id, { onDelete: "cascade" }),
    scriptRevision: integer("script_revision").notNull(),
    status: varchar("status", { length: 20 }).notNull().default("queued"),
    results: jsonb("results").$type<AutomationStepResult[]>(),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_automation_runs_script").on(table.scriptId, table.createdAt),
  ]
);
