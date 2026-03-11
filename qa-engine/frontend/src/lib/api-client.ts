/**
 * Configured ky HTTP client instance for backend API calls.
 *
 * Base URL: NEXT_PUBLIC_API_URL (default: http://localhost:4000)
 * Error handling: Parses backend error format and throws structured errors.
 */

import ky from "ky";

/** Backend API base URL from environment. */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Structured API error from the backend. */
export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

/** Custom error class for API failures. */
export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Pre-configured ky instance with:
 *   - Base URL pointing to backend
 *   - JSON content type
 *   - Error response parsing
 */
export const api = ky.create({
  prefixUrl: `${API_BASE_URL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30_000,
  hooks: {
    beforeError: [
      async (error) => {
        const { response } = error;
        if (response) {
          try {
            const body = (await response.json()) as { error?: ApiError };
            if (body.error) {
              throw new ApiRequestError(
                response.status,
                body.error.code,
                body.error.message,
                body.error.details
              );
            }
          } catch (parseError) {
            if (parseError instanceof ApiRequestError) {
              throw parseError;
            }
            // If JSON parsing fails, throw the original error
          }
        }
        return error;
      },
    ],
  },
});
