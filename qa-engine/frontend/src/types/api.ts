/**
 * API response shapes for type-safe fetch calls.
 */

export interface HealthResponse {
  status: "ok" | "degraded";
  db: "connected" | "disconnected" | "error";
  uptime: number;
  timestamp: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  hasMore: boolean;
  cursor?: string;
}
