/**
 * Export routes — generate Excel artifacts and track export history.
 *
 * Routes:
 *   POST /api/export          — Generate an .xlsx and stream it as a download
 *   POST /api/export/preview  — Preview the first rows that would be exported
 *   GET  /api/export/history  — Recent export history
 *   GET  /api/export/artifacts — Supported artifact types + implemented status
 */

import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { desc } from "drizzle-orm";
import { exportHistory } from "../../db/schema.js";
import { EXPORT_ARTIFACT_TYPES } from "../../lib/constants.js";
import {
  generateExport,
  previewExport,
  IMPLEMENTED_ARTIFACTS,
  type ExportFilters,
} from "../../services/export.service.js";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const FiltersSchema = Type.Optional(
  Type.Object({
    sessionId: Type.Optional(Type.String()),
    role: Type.Optional(Type.String()),
    workflow: Type.Optional(Type.String()),
    category: Type.Optional(Type.String()),
    priority: Type.Optional(Type.Array(Type.String())),
    dateFrom: Type.Optional(Type.String()),
    dateTo: Type.Optional(Type.String()),
  })
);

const BodySchema = Type.Object({
  artifactType: Type.String({ minLength: 1, maxLength: 30 }),
  filters: FiltersSchema,
});

export default async function exportRoutes(fastify: FastifyInstance): Promise<void> {
  /** GET /api/export/artifacts — supported artifact types + implemented flag. */
  fastify.get("/api/export/artifacts", async (_request, reply) => {
    const data = EXPORT_ARTIFACT_TYPES.map((artifactType) => ({
      artifactType,
      implemented: IMPLEMENTED_ARTIFACTS.includes(artifactType),
    }));
    return reply.send({ data });
  });

  /** POST /api/export — generate and stream the workbook. */
  fastify.post("/api/export", { schema: { body: BodySchema } }, async (request, reply) => {
    const { artifactType, filters } = request.body as {
      artifactType: string;
      filters?: ExportFilters;
    };

    const result = await generateExport(fastify.db, artifactType, filters ?? {});

    await fastify.db.insert(exportHistory).values({
      artifactType,
      filters: filters ?? {},
      rowCount: result.rowCount,
      fileName: result.fileName,
      fileSize: result.buffer.length,
    });

    request.log.info(
      { artifactType, rows: result.rowCount, bytes: result.buffer.length },
      "Export generated"
    );

    reply.header("Content-Type", XLSX_MIME);
    reply.header("Content-Disposition", `attachment; filename="${result.fileName}"`);
    return reply.send(result.buffer);
  });

  /** POST /api/export/preview — preview the rows that would be exported. */
  fastify.post("/api/export/preview", { schema: { body: BodySchema } }, async (request, reply) => {
    const { artifactType, filters } = request.body as {
      artifactType: string;
      filters?: ExportFilters;
    };
    const preview = await previewExport(fastify.db, artifactType, filters ?? {});
    return reply.send({ data: preview });
  });

  /** GET /api/export/history — recent exports. */
  fastify.get(
    "/api/export/history",
    {
      schema: {
        querystring: Type.Object({
          limit: Type.Optional(Type.Number({ minimum: 1, maximum: 200, default: 50 })),
        }),
      },
    },
    async (request, reply) => {
      const { limit = 50 } = request.query as { limit?: number };
      const rows = await fastify.db
        .select()
        .from(exportHistory)
        .orderBy(desc(exportHistory.createdAt))
        .limit(limit);
      return reply.send({ data: rows });
    }
  );
}
