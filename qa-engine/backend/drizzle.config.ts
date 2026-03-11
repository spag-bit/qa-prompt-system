import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://qa_user:qa_local_password@localhost:5432/qa_engine",
  },
  verbose: true,
  strict: true,
});
