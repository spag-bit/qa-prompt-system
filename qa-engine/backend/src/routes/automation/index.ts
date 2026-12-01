import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  automationRuns,
  automationScripts,
  settings,
  testCases,
} from "../../db/schema.js";
import { decrypt } from "../../lib/crypto.js";
import {
  buildPlaywrightCode,
  normalizeAutomationUrl,
  parseAutomationSteps,
} from "../../lib/automation.js";
import {
  AI_PROVIDERS,
  AI_PROVIDER_CODES,
  isAiProvider,
} from "../../lib/ai-providers.js";
import {
  ConflictError,
  ExternalServiceError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import { streamCompletion } from "../../services/ai-provider.js";
import { runAutomationPlan } from "../../services/automation-runner.js";

const PLAN_SYSTEM_PROMPT = `You are a QA browser-automation planner. Convert the supplied test case into a JSON object with a "steps" array. Return only valid JSON with no markdown or extra prose.

Each step must have a short "description" and exactly one supported action:
- click: locator
- fill: locator and value
- expectVisible: locator
- expectText: locator and value
- check or uncheck: locator
- selectOption: locator and value
- press: locator and value
- expectUrl: value (a URL substring)

A locator is one of:
- {"by":"role","role":"button","name":"Log in"} (role can be button, checkbox, combobox, heading, link, option, radio, or textbox)
- {"by":"label","value":"Username"} (by can be label, placeholder, text, testId, or css)
Use accessible roles or labels where possible. Do not invent credentials or selectors. Keep steps concise and limited to actions needed for the stated expected behavior. The test target is the supplied base URL; do not generate code, arbitrary JavaScript, navigation actions, or unsupported actions.`;

interface ProviderSettings {
  provider: (typeof AI_PROVIDER_CODES)[number];
  model: string;
  apiKey: string | null;
  baseUrl?: string;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The automation task failed.";
}

async function getProviderSettings(
  fastify: FastifyInstance,
): Promise<ProviderSettings> {
  const keys = [
    "default_ai_provider",
    "default_ai_model",
    "openai_compatible_base_url",
    ...AI_PROVIDER_CODES.map(
      (provider) => AI_PROVIDERS[provider].apiKeySetting,
    ).filter((key): key is string => key !== null),
  ];
  const rows = await fastify.db
    .select()
    .from(settings)
    .where(inArray(settings.key, keys));
  const settingsByKey = new Map(rows.map((setting) => [setting.key, setting]));

  const configuredProvider =
    settingsByKey.get("default_ai_provider")?.value ?? "anthropic";
  if (!isAiProvider(configuredProvider)) {
    throw new ValidationError(
      `Unknown default AI provider '${configuredProvider}'.`,
    );
  }

  const providerConfig = AI_PROVIDERS[configuredProvider];
  const model =
    settingsByKey.get("default_ai_model")?.value.trim() ||
    providerConfig.defaultModel;
  if (!model) {
    throw new ValidationError(
      `Set a default model for ${providerConfig.label} in Settings first.`,
    );
  }

  const apiKeySetting = providerConfig.apiKeySetting
    ? settingsByKey.get(providerConfig.apiKeySetting)
    : undefined;
  if (!apiKeySetting && providerConfig.requiresApiKey) {
    throw new ValidationError(
      `${providerConfig.label} API key is not configured. Add it in Settings.`,
    );
  }

  let apiKey: string | null = null;
  if (apiKeySetting) {
    try {
      apiKey = apiKeySetting.isEncrypted
        ? decrypt(apiKeySetting.value, fastify.config.APP_ENCRYPTION_SECRET)
        : apiKeySetting.value;
    } catch {
      throw new ValidationError(
        `Failed to decrypt the ${providerConfig.label} API key. Please re-save it in Settings.`,
      );
    }
  }

  const baseUrl = settingsByKey.get("openai_compatible_base_url")?.value;
  if (configuredProvider === "openai_compatible" && !baseUrl) {
    throw new ValidationError(
      "OpenAI-compatible base URL is not configured. Set it in Settings.",
    );
  }

  return {
    provider: configuredProvider,
    model,
    apiKey,
    ...(configuredProvider === "openai_compatible" ? { baseUrl } : {}),
  };
}

function parseGeneratedPlan(text: string, providerLabel: string) {
  const json = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch {
    throw new ExternalServiceError(
      providerLabel,
      "The AI returned an invalid automation plan. Try generating it again.",
    );
  }

  try {
    return parseAutomationSteps(parsed);
  } catch {
    throw new ExternalServiceError(
      providerLabel,
      "The AI returned unsupported automation steps. Try generating the plan again.",
    );
  }
}

async function findTestCase(fastify: FastifyInstance, id: string) {
  const result = await fastify.db
    .select()
    .from(testCases)
    .where(eq(testCases.id, id))
    .limit(1);
  const testCase = result[0];
  if (!testCase) throw new NotFoundError("Test case", id);
  return testCase;
}

export default async function automationRoutes(
  fastify: FastifyInstance,
): Promise<void> {
  fastify.get("/api/automation/cases", async (_request, reply) => {
    const cases = await fastify.db
      .select()
      .from(testCases)
      .orderBy(desc(testCases.updatedAt))
      .limit(100);
    return reply.send({ data: cases });
  });

  fastify.post(
    "/api/automation/cases",
    {
      schema: {
        body: Type.Object({
          title: Type.String({ minLength: 1, maxLength: 200 }),
          baseUrl: Type.String({ minLength: 1, maxLength: 2048 }),
          instructions: Type.String({ minLength: 5, maxLength: 20_000 }),
        }),
      },
    },
    async (request, reply) => {
      const { title, baseUrl, instructions } = request.body as {
        title: string;
        baseUrl: string;
        instructions: string;
      };
      const normalizedTitle = title.trim();
      const normalizedInstructions = instructions.trim();
      if (!normalizedTitle || !normalizedInstructions) {
        throw new ValidationError(
          "Test case title and instructions are required.",
        );
      }
      const [created] = await fastify.db
        .insert(testCases)
        .values({
          title: normalizedTitle,
          baseUrl: normalizeAutomationUrl(baseUrl.trim()),
          instructions: normalizedInstructions,
        })
        .returning();
      return reply.status(201).send({ data: created });
    },
  );

  fastify.get(
    "/api/automation/cases/:caseId",
    {
      schema: {
        params: Type.Object({ caseId: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { caseId } = request.params as { caseId: string };
      const testCase = await findTestCase(fastify, caseId);
      const scripts = await fastify.db
        .select()
        .from(automationScripts)
        .where(eq(automationScripts.testCaseId, caseId))
        .orderBy(desc(automationScripts.createdAt))
        .limit(10);

      const runs = scripts.length
        ? await fastify.db
            .select()
            .from(automationRuns)
            .where(
              inArray(
                automationRuns.scriptId,
                scripts.map((script) => script.id),
              ),
            )
            .orderBy(desc(automationRuns.createdAt))
            .limit(50)
        : [];
      const runsByScript = new Map<string, typeof runs>();
      for (const run of runs) {
        const scriptRuns = runsByScript.get(run.scriptId) ?? [];
        if (scriptRuns.length < 5) scriptRuns.push(run);
        runsByScript.set(run.scriptId, scriptRuns);
      }

      return reply.send({
        data: {
          ...testCase,
          scripts: scripts.map((script) => ({
            ...script,
            runs: runsByScript.get(script.id) ?? [],
          })),
        },
      });
    },
  );

  fastify.post(
    "/api/automation/cases/:caseId/generate",
    {
      schema: {
        params: Type.Object({ caseId: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { caseId } = request.params as { caseId: string };
      const testCase = await findTestCase(fastify, caseId);
      const provider = await getProviderSettings(fastify);
      let generatedText = "";
      await streamCompletion(
        {
          provider: provider.provider,
          model: provider.model,
          apiKey: provider.apiKey,
          baseUrl: provider.baseUrl,
          systemPrompt: PLAN_SYSTEM_PROMPT,
          messages: [
            {
              role: "user",
              content: JSON.stringify({
                title: testCase.title,
                baseUrl: testCase.baseUrl,
                instructions: testCase.instructions,
              }),
            },
          ],
        },
        (text) => {
          generatedText += text;
        },
      );

      const steps = parseGeneratedPlan(
        generatedText,
        AI_PROVIDERS[provider.provider].label,
      );
      const code = buildPlaywrightCode(testCase.title, testCase.baseUrl, steps);
      const script = await fastify.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(automationScripts)
          .values({
            testCaseId: caseId,
            provider: provider.provider,
            model: provider.model,
            code,
            steps,
          })
          .returning();
        await tx
          .update(testCases)
          .set({ isAutomated: false, updatedAt: new Date() })
          .where(eq(testCases.id, caseId));
        return created;
      });

      return reply.status(201).send({ data: script });
    },
  );

  fastify.patch(
    "/api/automation/scripts/:scriptId/steps",
    {
      schema: {
        params: Type.Object({ scriptId: Type.String({ format: "uuid" }) }),
        body: Type.Object({ steps: Type.Unknown() }),
      },
    },
    async (request, reply) => {
      const { scriptId } = request.params as { scriptId: string };
      const { steps: rawSteps } = request.body as { steps: unknown };
      const [script] = await fastify.db
        .select()
        .from(automationScripts)
        .where(eq(automationScripts.id, scriptId))
        .limit(1);
      if (!script) throw new NotFoundError("Automation script", scriptId);
      const testCase = await findTestCase(fastify, script.testCaseId);
      const steps = parseAutomationSteps(rawSteps);
      const updated = await fastify.db.transaction(async (tx) => {
        const [changed] = await tx
          .update(automationScripts)
          .set({
            steps,
            code: buildPlaywrightCode(testCase.title, testCase.baseUrl, steps),
            status: "draft",
            revision: script.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(automationScripts.id, scriptId))
          .returning();
        await tx
          .update(testCases)
          .set({ isAutomated: false, updatedAt: new Date() })
          .where(eq(testCases.id, testCase.id));
        return changed;
      });
      return reply.send({ data: updated });
    },
  );

  fastify.post(
    "/api/automation/scripts/:scriptId/runs",
    {
      schema: {
        params: Type.Object({ scriptId: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { scriptId } = request.params as { scriptId: string };
      const [script] = await fastify.db
        .select()
        .from(automationScripts)
        .where(eq(automationScripts.id, scriptId))
        .limit(1);
      if (!script) throw new NotFoundError("Automation script", scriptId);
      const testCase = await findTestCase(fastify, script.testCaseId);

      const activeRuns = await fastify.db
        .select({ id: automationRuns.id })
        .from(automationRuns)
        .where(
          and(
            eq(automationRuns.scriptId, scriptId),
            inArray(automationRuns.status, ["queued", "running"]),
          ),
        )
        .limit(1);
      if (activeRuns.length) {
        throw new ConflictError("This automation script is already running.");
      }

      const [run] = await fastify.db
        .insert(automationRuns)
        .values({
          scriptId,
          scriptRevision: script.revision,
          status: "running",
          startedAt: new Date(),
        })
        .returning();
      if (!run) throw new Error("Automation run was not created.");

      void runAutomationPlan(
        testCase,
        script.steps,
        fastify.config.PLAYWRIGHT_WS_ENDPOINT,
        fastify.log,
      )
        .then(async (result) => {
          await fastify.db
            .update(automationRuns)
            .set({
              status: result.status,
              results: result.results,
              error: result.error,
              finishedAt: new Date(),
            })
            .where(eq(automationRuns.id, run.id));
        })
        .catch(async (error: unknown) => {
          fastify.log.error(
            { err: error, runId: run.id },
            "Automation run failed",
          );
          try {
            await fastify.db
              .update(automationRuns)
              .set({
                status: "failed",
                error: getErrorMessage(error),
                finishedAt: new Date(),
              })
              .where(eq(automationRuns.id, run.id));
          } catch (persistError) {
            fastify.log.error(
              { err: persistError, runId: run.id },
              "Failed to persist automation run failure",
            );
          }
        });

      return reply.status(202).send({ data: run });
    },
  );

  fastify.get(
    "/api/automation/runs/:runId",
    {
      schema: {
        params: Type.Object({ runId: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { runId } = request.params as { runId: string };
      const [run] = await fastify.db
        .select()
        .from(automationRuns)
        .where(eq(automationRuns.id, runId))
        .limit(1);
      if (!run) throw new NotFoundError("Automation run", runId);
      return reply.send({ data: run });
    },
  );

  fastify.post(
    "/api/automation/scripts/:scriptId/approve",
    {
      schema: {
        params: Type.Object({ scriptId: Type.String({ format: "uuid" }) }),
      },
    },
    async (request, reply) => {
      const { scriptId } = request.params as { scriptId: string };
      const [script] = await fastify.db
        .select()
        .from(automationScripts)
        .where(eq(automationScripts.id, scriptId))
        .limit(1);
      if (!script) throw new NotFoundError("Automation script", scriptId);

      const [latestRun] = await fastify.db
        .select()
        .from(automationRuns)
        .where(eq(automationRuns.scriptId, scriptId))
        .orderBy(desc(automationRuns.createdAt))
        .limit(1);
      if (
        latestRun?.status !== "passed" ||
        latestRun.scriptRevision !== script.revision
      ) {
        throw new ValidationError(
          "Run this script successfully before marking the test case automated.",
        );
      }

      const approved = await fastify.db.transaction(async (tx) => {
        const [changed] = await tx
          .update(automationScripts)
          .set({ status: "approved", updatedAt: new Date() })
          .where(
            and(
              eq(automationScripts.id, scriptId),
              eq(automationScripts.revision, script.revision),
            ),
          )
          .returning();
        if (!changed) {
          throw new ConflictError(
            "The script changed while it was being approved. Run the latest revision first.",
          );
        }
        await tx
          .update(testCases)
          .set({ isAutomated: true, updatedAt: new Date() })
          .where(eq(testCases.id, script.testCaseId));
        return changed;
      });

      return reply.send({ data: approved });
    },
  );
}
