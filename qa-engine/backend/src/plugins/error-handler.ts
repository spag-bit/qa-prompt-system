/**
 * Global error handler plugin.
 *
 * Catches all errors and returns a consistent JSON response:
 * {
 *   "error": {
 *     "code": "VALIDATION_ERROR",
 *     "message": "Human-readable description",
 *     "details": [...]
 *   }
 * }
 *
 * Stack traces and internal paths are NEVER exposed to the client.
 */

import fp from "fastify-plugin";
import type { FastifyInstance, FastifyError, FastifyRequest, FastifyReply } from "fastify";
import { AppError } from "../lib/errors.js";

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

async function errorHandlerPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.setErrorHandler(
    (error: FastifyError | AppError | Error, request: FastifyRequest, reply: FastifyReply) => {
      // Application errors — known, structured
      if (error instanceof AppError) {
        const response: ErrorResponse = {
          error: {
            code: error.code,
            message: error.message,
            ...(error.details !== undefined && { details: error.details }),
          },
        };

        request.log.warn(
          { code: error.code, statusCode: error.statusCode, path: request.url },
          error.message
        );

        return reply.status(error.statusCode).send(response);
      }

      // Fastify validation errors (from TypeBox schemas)
      if ("validation" in error && error.validation) {
        const response: ErrorResponse = {
          error: {
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
            details: error.validation,
          },
        };

        request.log.warn({ path: request.url, validation: error.validation }, "Validation error");

        return reply.status(400).send(response);
      }

      // Unexpected errors — log full details, return generic message
      request.log.error(
        { err: error, path: request.url, method: request.method },
        "Unhandled error"
      );

      const response: ErrorResponse = {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred",
        },
      };

      return reply.status(500).send(response);
    }
  );
}

export default fp(errorHandlerPlugin, {
  name: "error-handler",
  dependencies: [],
});
