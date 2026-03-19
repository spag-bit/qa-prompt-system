/**
 * Assembly routes — assemble system prompts from role + workflow combinations.
 *
 * Routes:
 *   POST   /api/assembly/preview     — Assemble and return prompt (no save)
 *   GET    /api/assembly/roles       — List available roles with metadata
 *   GET    /api/assembly/workflows   — List available workflows
 */

import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { assemblePrompt } from "../../services/assembler.js";
import { ROLES } from "../../lib/assembler/roles.js";
import { WORKFLOWS } from "../../lib/assembler/workflows.js";
import { ROLE_CODES, WORKFLOW_CODES } from "../../lib/assembler/types.js";

export default async function assemblyRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * POST /api/assembly/preview — Assemble a prompt for the given role + workflow.
   *
   * Returns the full assembled content, token estimate, and content hash.
   * Does not persist to assembled_prompts table (use for preview only).
   */
  fastify.post(
    "/api/assembly/preview",
    {
      schema: {
        body: Type.Object({
          roleCode: Type.String({ minLength: 2, maxLength: 10 }),
          workflowCode: Type.String({ minLength: 5, maxLength: 15 }),
        }),
      },
    },
    async (request, reply) => {
      const { roleCode, workflowCode } = request.body as {
        roleCode: string;
        workflowCode: string;
      };

      const result = await assemblePrompt(fastify.db, roleCode, workflowCode);

      request.log.info(
        { roleCode, workflowCode, tokens: result.tokenEstimate },
        "Prompt assembled"
      );

      return reply.send({
        data: {
          content: result.content,
          tokenEstimate: result.tokenEstimate,
          hash: result.hash,
          roleCode: roleCode.toLowerCase(),
          workflowCode: workflowCode.toLowerCase(),
          assembledAt: new Date().toISOString(),
        },
      });
    }
  );

  /**
   * GET /api/assembly/roles — List all available roles with metadata.
   */
  fastify.get("/api/assembly/roles", async (_request, reply) => {
    const roles = ROLE_CODES.map((code) => ({
      code,
      name: ROLES[code].name,
      primaryWorkflows: ROLES[code].primary,
    }));

    return reply.send({ data: roles });
  });

  /**
   * GET /api/assembly/workflows — List all available workflows.
   */
  fastify.get("/api/assembly/workflows", async (_request, reply) => {
    const workflows = WORKFLOW_CODES.map((code) => ({
      code,
      name: WORKFLOWS[code],
    }));

    return reply.send({ data: workflows });
  });
}
