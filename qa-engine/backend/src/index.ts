/**
 * QA Context Engine — Fastify API Server
 *
 * Entry point: registers plugins, routes, and starts the server.
 *
 * Architecture:
 *   Plugins  → CORS, Database, Error Handler
 *   Routes   → Health, Modules, Assembly, Sessions, Chat, Settings, Integrations, Export
 *   Config   → Environment variable validation via @fastify/env
 */

import Fastify from "fastify";
import fastifyEnv from "@fastify/env";
import { EnvSchema } from "./config.js";
import corsPlugin from "./plugins/cors.js";
import databasePlugin from "./plugins/database.js";
import errorHandlerPlugin from "./plugins/error-handler.js";
import healthRoutes from "./routes/health/index.js";
import moduleRoutes from "./routes/modules/index.js";
import assemblyRoutes from "./routes/assembly/index.js";
import settingsRoutes from "./routes/settings/index.js";
import sessionRoutes from "./routes/sessions/index.js";
import chatRoutes from "./routes/chat/index.js";
import dashboardRoutes from "./routes/dashboard/index.js";
import integrationRoutes from "./routes/integrations/index.js";
import exportRoutes from "./routes/export/index.js";
import automationRoutes from "./routes/automation/index.js";

/**
 * Build and configure the Fastify server instance.
 *
 * @returns Configured Fastify instance (not yet listening).
 */
async function buildServer() {
  const server = Fastify({
    logger: {
      level: process.env.NODE_ENV === "production" ? "info" : "debug",
      transport:
        process.env.NODE_ENV !== "production"
          ? { target: "pino-pretty", options: { colorize: true } }
          : undefined,
    },
  });

  // ── Environment validation ──
  await server.register(fastifyEnv, {
    schema: EnvSchema,
    dotenv: true,
  });

  // Allow empty body with application/json content-type (e.g. DELETE requests)
  server.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (_req: unknown, body: string, done: (err: Error | null, result?: unknown) => void) => {
      if (!body || body.trim() === "") {
        done(null, undefined);
        return;
      }
      try {
        done(null, JSON.parse(body));
      } catch (err) {
        done(err as Error, undefined);
      }
    }
  );

  // ── Plugins ──
  await server.register(errorHandlerPlugin);
  await server.register(databasePlugin);
  await server.register(corsPlugin);

  // ── Routes ──
  await server.register(healthRoutes);

  await server.register(moduleRoutes);
  await server.register(assemblyRoutes);

  await server.register(settingsRoutes);
  await server.register(sessionRoutes);

  await server.register(chatRoutes);
  await server.register(dashboardRoutes);

  await server.register(integrationRoutes);
  await server.register(exportRoutes);
  await server.register(automationRoutes);

  return server;
}

/**
 * Start the server.
 */
async function start(): Promise<void> {
  const server = await buildServer();

  try {
    const address = await server.listen({
      host: server.config.HOST,
      port: server.config.PORT,
    });

    server.log.info(`🚀 QA Context Engine API running at ${address}`);
    server.log.info(`   Environment: ${server.config.NODE_ENV}`);
    server.log.info(`   Health check: ${address}/api/health`);
  } catch (error) {
    server.log.fatal(error, "Failed to start server");
    process.exit(1);
  }
}

start();
