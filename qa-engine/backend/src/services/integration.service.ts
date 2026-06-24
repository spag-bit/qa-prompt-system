/**
 * Integration service — orchestrates persistence, encryption, and adapters.
 *
 * Responsibilities:
 *   - CRUD over the integration_configs table (tokens encrypted at rest)
 *   - Build a live provider adapter from a stored config (token decrypted)
 *   - Run test-connection / sync / named actions and record them in
 *     integration_sync_log, updating the config's connection status
 *
 * Auth tokens are NEVER returned to clients — toPublic() strips them.
 */

import { eq, and, desc } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { integrationConfigs, integrationSyncLog } from "../db/schema.js";
import { encrypt, decrypt } from "../lib/crypto.js";
import { NotFoundError, ValidationError } from "../lib/errors.js";
import { INTEGRATION_PROVIDERS, type IntegrationProvider } from "../lib/constants.js";
import { createIntegration, isProviderImplemented } from "../lib/integrations/registry.js";
import type { BaseIntegration } from "../lib/integrations/base.js";
import type {
  IntegrationCredentials,
  TestConnectionResult,
  SyncResult,
} from "../lib/integrations/types.js";

type IntegrationRow = typeof integrationConfigs.$inferSelect;

/** Client-safe view of an integration config (no auth token). */
export interface PublicIntegration {
  id: string;
  provider: string;
  name: string;
  baseUrl: string;
  projectKey: string | null;
  extraConfig: unknown;
  isActive: boolean;
  lastSyncedAt: Date | null;
  status: string;
  hasToken: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface CreateInput {
  provider: string;
  name: string;
  baseUrl: string;
  authToken: string;
  projectKey?: string | null;
  extraConfig?: Record<string, unknown>;
}

interface UpdateInput {
  name?: string;
  baseUrl?: string;
  authToken?: string;
  projectKey?: string | null;
  extraConfig?: Record<string, unknown>;
  isActive?: boolean;
}

interface AdHocConnectionInput {
  provider: string;
  baseUrl: string;
  authToken: string;
  projectKey?: string | null;
  extraConfig?: Record<string, unknown>;
}

/** Strip the secret token before returning a config to a client. */
export function toPublic(row: IntegrationRow): PublicIntegration {
  return {
    id: row.id,
    provider: row.provider,
    name: row.name,
    baseUrl: row.baseUrl,
    projectKey: row.projectKey,
    extraConfig: row.extraConfig,
    isActive: row.isActive,
    lastSyncedAt: row.lastSyncedAt,
    status: row.status,
    hasToken: Boolean(row.authToken),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Narrow an arbitrary string to a known provider, or throw. */
function assertProvider(provider: string): asserts provider is IntegrationProvider {
  if (!INTEGRATION_PROVIDERS.includes(provider as IntegrationProvider)) {
    throw new ValidationError(
      `Unknown provider '${provider}'. Valid: ${INTEGRATION_PROVIDERS.join(", ")}`
    );
  }
}

/** List supported providers and whether each has a working adapter. */
export function listProviders(): Array<{ provider: IntegrationProvider; implemented: boolean }> {
  return INTEGRATION_PROVIDERS.map((provider) => ({
    provider,
    implemented: isProviderImplemented(provider),
  }));
}

/** List integration configs (token-stripped). */
export async function listIntegrations(
  db: Database,
  filters: { provider?: string; isActive?: boolean } = {}
): Promise<PublicIntegration[]> {
  const conditions = [];
  if (filters.provider) {
    conditions.push(eq(integrationConfigs.provider, filters.provider));
  }
  if (filters.isActive !== undefined) {
    conditions.push(eq(integrationConfigs.isActive, filters.isActive));
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select()
    .from(integrationConfigs)
    .where(whereClause)
    .orderBy(desc(integrationConfigs.createdAt));

  return rows.map(toPublic);
}

/** Fetch a raw config row (with encrypted token), or throw 404. */
export async function getIntegrationRow(db: Database, id: string): Promise<IntegrationRow> {
  const rows = await db
    .select()
    .from(integrationConfigs)
    .where(eq(integrationConfigs.id, id))
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw new NotFoundError("Integration", id);
  }
  return row;
}

/** Fetch a single config as a client-safe view. */
export async function getIntegration(db: Database, id: string): Promise<PublicIntegration> {
  return toPublic(await getIntegrationRow(db, id));
}

/** Create a config; the auth token is encrypted before storage. */
export async function createIntegrationConfig(
  db: Database,
  secret: string,
  input: CreateInput
): Promise<PublicIntegration> {
  assertProvider(input.provider);

  const [row] = await db
    .insert(integrationConfigs)
    .values({
      provider: input.provider,
      name: input.name,
      baseUrl: input.baseUrl,
      authToken: encrypt(input.authToken, secret),
      projectKey: input.projectKey ?? null,
      extraConfig: input.extraConfig ?? {},
    })
    .returning();

  return toPublic(row!);
}

/** Update a config; re-encrypts the token only when a new one is provided. */
export async function updateIntegrationConfig(
  db: Database,
  secret: string,
  id: string,
  patch: UpdateInput
): Promise<PublicIntegration> {
  await getIntegrationRow(db, id); // 404 if missing

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.name !== undefined) updateData.name = patch.name;
  if (patch.baseUrl !== undefined) updateData.baseUrl = patch.baseUrl;
  if (patch.projectKey !== undefined) updateData.projectKey = patch.projectKey;
  if (patch.extraConfig !== undefined) updateData.extraConfig = patch.extraConfig;
  if (patch.isActive !== undefined) updateData.isActive = patch.isActive;
  if (patch.authToken) updateData.authToken = encrypt(patch.authToken, secret);

  const [row] = await db
    .update(integrationConfigs)
    .set(updateData)
    .where(eq(integrationConfigs.id, id))
    .returning();

  return toPublic(row!);
}

/** Delete a config (cascades to its sync log), or throw 404. */
export async function deleteIntegrationConfig(db: Database, id: string): Promise<void> {
  const result = await db
    .delete(integrationConfigs)
    .where(eq(integrationConfigs.id, id))
    .returning({ id: integrationConfigs.id });

  if (result.length === 0) {
    throw new NotFoundError("Integration", id);
  }
}

/** Build a live adapter from a stored config (token decrypted in memory). */
async function buildAdapter(
  db: Database,
  secret: string,
  id: string
): Promise<{ row: IntegrationRow; adapter: BaseIntegration }> {
  const row = await getIntegrationRow(db, id);
  const creds: IntegrationCredentials = {
    baseUrl: row.baseUrl,
    authToken: decrypt(row.authToken, secret),
    projectKey: row.projectKey,
    extraConfig: (row.extraConfig ?? {}) as Record<string, unknown>,
  };
  const adapter = createIntegration(row.provider as IntegrationProvider, creds);
  return { row, adapter };
}

/** Append a row to the sync audit log. */
async function logSync(
  db: Database,
  integrationId: string,
  action: string,
  status: "success" | "error",
  details: unknown
): Promise<void> {
  await db.insert(integrationSyncLog).values({
    integrationId,
    action,
    status,
    details: details ?? null,
  });
}

/** Test a stored connection and persist the resulting status. */
export async function testConnection(
  db: Database,
  secret: string,
  id: string
): Promise<TestConnectionResult> {
  const { row, adapter } = await buildAdapter(db, secret, id);
  try {
    const result = await adapter.testConnection();
    await db
      .update(integrationConfigs)
      .set({ status: "connected", updatedAt: new Date() })
      .where(eq(integrationConfigs.id, row.id));
    await logSync(db, row.id, "test_connection", "success", result.details ?? { message: result.message });
    return result;
  } catch (err) {
    await db
      .update(integrationConfigs)
      .set({ status: "error", updatedAt: new Date() })
      .where(eq(integrationConfigs.id, row.id));
    await logSync(db, row.id, "test_connection", "error", {
      message: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

/** Test an ad-hoc (unsaved) connection — used by the "test before save" form. */
export async function testAdHocConnection(
  input: AdHocConnectionInput
): Promise<TestConnectionResult> {
  assertProvider(input.provider);
  const adapter = createIntegration(input.provider, {
    baseUrl: input.baseUrl,
    authToken: input.authToken,
    projectKey: input.projectKey ?? null,
    extraConfig: input.extraConfig ?? {},
  });
  return adapter.testConnection();
}

/** Run a sync, update lastSyncedAt, and record the outcome. */
export async function runSync(db: Database, secret: string, id: string): Promise<SyncResult> {
  const { row, adapter } = await buildAdapter(db, secret, id);
  try {
    const result = await adapter.sync();
    await db
      .update(integrationConfigs)
      .set({ status: "connected", lastSyncedAt: new Date(), updatedAt: new Date() })
      .where(eq(integrationConfigs.id, row.id));
    await logSync(db, row.id, "sync", "success", {
      itemsSynced: result.itemsSynced,
      summary: result.summary,
    });
    return result;
  } catch (err) {
    await logSync(db, row.id, "sync", "error", {
      message: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

/** Dispatch a named provider capability and record the outcome. */
export async function runAction(
  db: Database,
  secret: string,
  id: string,
  action: string,
  params: Record<string, unknown>
): Promise<unknown> {
  const { row, adapter } = await buildAdapter(db, secret, id);
  try {
    const result = await adapter.runAction(action, params);
    await logSync(db, row.id, `action:${action}`, "success", { params });
    return result;
  } catch (err) {
    await logSync(db, row.id, `action:${action}`, "error", {
      message: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

/** Recent sync-log entries for a config. */
export async function getSyncLog(db: Database, id: string, limit = 50) {
  await getIntegrationRow(db, id); // 404 if missing
  return db
    .select()
    .from(integrationSyncLog)
    .where(eq(integrationSyncLog.integrationId, id))
    .orderBy(desc(integrationSyncLog.createdAt))
    .limit(limit);
}
