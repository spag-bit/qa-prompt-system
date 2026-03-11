/**
 * Typed application error classes.
 *
 * Every error includes:
 *   - code:       Machine-readable error code (UPPER_SNAKE_CASE)
 *   - message:    Human-readable description
 *   - statusCode: HTTP status code for the response
 *   - details:    Optional additional context
 */

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(
    code: string,
    message: string,
    statusCode: number,
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

/** 404 — Resource not found. */
export class NotFoundError extends AppError {
  constructor(resource: string, identifier?: string) {
    const message = identifier
      ? `${resource} '${identifier}' not found`
      : `${resource} not found`;
    super("NOT_FOUND", message, 404);
    this.name = "NotFoundError";
  }
}

/** 400 — Request validation failed. */
export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super("VALIDATION_ERROR", message, 400, details);
    this.name = "ValidationError";
  }
}

/** 409 — Conflict (duplicate, constraint violation). */
export class ConflictError extends AppError {
  constructor(message: string) {
    super("CONFLICT", message, 409);
    this.name = "ConflictError";
  }
}

/** 401 — Unauthorized (missing or invalid credentials). */
export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super("UNAUTHORIZED", message, 401);
    this.name = "UnauthorizedError";
  }
}

/** 403 — Forbidden (authenticated but not permitted). */
export class ForbiddenError extends AppError {
  constructor(message = "Insufficient permissions") {
    super("FORBIDDEN", message, 403);
    this.name = "ForbiddenError";
  }
}

/** 500 — Internal server error (unexpected). */
export class InternalError extends AppError {
  constructor(message = "An unexpected error occurred", details?: unknown) {
    super("INTERNAL_ERROR", message, 500, details);
    this.name = "InternalError";
  }
}

/** 502 — External service error (Anthropic API, Jira, Jenkins, etc.). */
export class ExternalServiceError extends AppError {
  constructor(service: string, message: string, details?: unknown) {
    super("EXTERNAL_SERVICE_ERROR", `${service}: ${message}`, 502, details);
    this.name = "ExternalServiceError";
  }
}
