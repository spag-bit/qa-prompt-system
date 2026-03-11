/**
 * CORS plugin — allows requests from the frontend origin only.
 */

import fp from "fastify-plugin";
import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";

async function corsPlugin(fastify: FastifyInstance): Promise<void> {
  await fastify.register(cors, {
    origin: fastify.config.CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  });

  fastify.log.info({ origin: fastify.config.CORS_ORIGIN }, "CORS configured");
}

export default fp(corsPlugin, {
  name: "cors",
  dependencies: [],
});
