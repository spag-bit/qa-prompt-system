#!/usr/bin/env node

/**
 * QA Context Engine — MCP Server
 *
 * Standalone MCP server for IDE integration (Claude Code, VS Code, etc.).
 * Uses stdio transport. Reads modules directly from qa-prompt-system/ filesystem.
 *
 * Tools:
 *   assemble_prompt  — Assemble a complete prompt for a role+workflow
 *   list_roles       — List all available roles with primary workflows
 *   list_workflows   — List all available workflows
 *   get_module       — Read a single module by category+slug
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  assemblePrompt,
  listRoles,
  listWorkflows,
  getModule,
} from "./tools.js";

const server = new McpServer({
  name: "qa-context-engine",
  version: "0.1.0",
});

// ── Tool: assemble_prompt ──

server.tool(
  "assemble_prompt",
  "Assemble a complete QA prompt for a given role and workflow combination. Returns the full prompt text, token estimate, and content hash.",
  {
    roleCode: z.string().describe("Role code (e.g., 'sqe', 'tae', 'ql')"),
    workflowCode: z.string().describe("Workflow code (e.g., 'wf4_td', 'wf6_ta')"),
  },
  async ({ roleCode, workflowCode }) => {
    try {
      const result = await assemblePrompt(roleCode, workflowCode);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${(err as Error).message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// ── Tool: list_roles ──

server.tool(
  "list_roles",
  "List all available QA roles with their display names and primary workflow associations.",
  {},
  async () => {
    const roles = listRoles();
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ roles }, null, 2),
        },
      ],
    };
  }
);

// ── Tool: list_workflows ──

server.tool(
  "list_workflows",
  "List all available QA workflows with their codes and display names.",
  {},
  async () => {
    const workflows = listWorkflows();
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ workflows }, null, 2),
        },
      ],
    };
  }
);

// ── Tool: get_module ──

server.tool(
  "get_module",
  "Read a single QA module file by category and slug. Returns the module name and full markdown content.",
  {
    category: z.string().describe("Module category (persona, workflow, rule, context, response, integration, scenario)"),
    slug: z.string().describe("Module slug/filename without extension (e.g., 'sqe', 'wf4_td', 'naming_conventions')"),
  },
  async ({ category, slug }) => {
    try {
      const result = await getModule(category, slug);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${(err as Error).message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// ── Start server ──

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("MCP server failed to start:", err);
  process.exit(1);
});
