import { Type, type Static } from "@sinclair/typebox";

/**
 * Environment variable schema — validated at startup by @fastify/env.
 * All values are required unless marked with a default.
 */
export const EnvSchema = Type.Object({
  NODE_ENV: Type.Union(
    [Type.Literal("development"), Type.Literal("production"), Type.Literal("test")],
    { default: "development" }
  ),
  HOST: Type.String({ default: "0.0.0.0" }),
  PORT: Type.Number({ default: 4000 }),
  DATABASE_URL: Type.String(),
  APP_ENCRYPTION_SECRET: Type.String({ minLength: 32 }),
  CORS_ORIGIN: Type.String({ default: "http://localhost:3000" }),
  PLAYWRIGHT_WS_ENDPOINT: Type.Optional(Type.String()),
});

export type EnvConfig = Static<typeof EnvSchema>;

/**
 * Augment Fastify instance to include typed config.
 */
declare module "fastify" {
  interface FastifyInstance {
    config: EnvConfig;
  }
}
