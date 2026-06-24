/**
 * BaseIntegration — abstract base for all external provider adapters.
 *
 * Provides a shared HTTP client with:
 *   - per-provider auth header injection (Basic, Bearer, etc.)
 *   - request timeout via AbortController
 *   - retry with exponential backoff on transient failures (429 / 5xx / network)
 *   - consistent error shaping (ExternalServiceError → HTTP 502)
 *
 * Concrete adapters implement authHeaders(), testConnection(), sync(), and
 * actions(); everything else (URL building, retries, parsing) is shared here.
 */

import { ExternalServiceError } from "../errors.js";
import type { IntegrationProvider } from "../constants.js";
import type {
  IntegrationCredentials,
  TestConnectionResult,
  SyncResult,
  IntegrationAction,
  HttpRequestOptions,
} from "./types.js";

/** Total request timeout per attempt. */
const DEFAULT_TIMEOUT_MS = 15_000;
/** Retries after the initial attempt (so up to 3 total attempts). */
const MAX_RETRIES = 2;
/** Base backoff delay; doubles each retry. */
const RETRY_BASE_DELAY_MS = 300;
/** HTTP statuses worth retrying. */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

export abstract class BaseIntegration {
  /** Provider identifier, used in error messages and logging. */
  abstract readonly provider: IntegrationProvider;

  protected readonly creds: IntegrationCredentials;

  constructor(creds: IntegrationCredentials) {
    this.creds = creds;
  }

  /** Provider-specific authentication headers. */
  protected abstract authHeaders(): Record<string, string>;

  /** Verify the credentials reach the provider. */
  abstract testConnection(): Promise<TestConnectionResult>;

  /** Pull provider data into the engine (provider-defined scope). */
  abstract sync(): Promise<SyncResult>;

  /** Named capabilities this provider exposes (e.g. list_projects, create_issue). */
  abstract actions(): Record<string, IntegrationAction>;

  /** Invoke a named capability; throws if the provider does not support it. */
  async runAction(name: string, params: Record<string, unknown>): Promise<unknown> {
    const available = this.actions();
    const action = available[name];
    if (!action) {
      const supported = Object.keys(available).join(", ") || "none";
      throw new ExternalServiceError(
        this.provider,
        `Unsupported action '${name}'. Available: ${supported}`
      );
    }
    return action(params);
  }

  /**
   * Shared HTTP client — handles auth, timeout, retries, and error shaping.
   *
   * @param path    - Path appended to the configured baseUrl.
   * @param options - Method, query, body, and extra headers.
   * @returns Parsed JSON body (or raw text for non-JSON responses).
   */
  protected async request<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
    const { method = "GET", query, body, headers = {} } = options;

    let url: string;
    try {
      url = this.buildUrl(path, query);
    } catch {
      throw new ExternalServiceError(this.provider, `Invalid base URL '${this.creds.baseUrl}'`);
    }

    const requestHeaders: Record<string, string> = {
      Accept: "application/json",
      ...this.authHeaders(),
      ...headers,
    };

    let payload: string | undefined;
    if (body !== undefined) {
      payload = typeof body === "string" ? body : JSON.stringify(body);
      if (!("Content-Type" in requestHeaders)) {
        requestHeaders["Content-Type"] = "application/json";
      }
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

      try {
        const res = await fetch(url, {
          method,
          headers: requestHeaders,
          body: payload,
          signal: controller.signal,
        });

        if (res.ok) {
          return await this.parseBody<T>(res);
        }

        const detail = await this.safeReadText(res);
        const httpError = new ExternalServiceError(
          this.provider,
          `HTTP ${res.status} ${res.statusText}${detail ? ` — ${detail}` : ""}`,
          { status: res.status }
        );

        if (RETRYABLE_STATUS.has(res.status) && attempt < MAX_RETRIES) {
          lastError = httpError;
          await this.backoff(attempt);
          continue;
        }
        throw httpError;
      } catch (err) {
        // Already-shaped provider error → propagate as-is.
        if (err instanceof ExternalServiceError) {
          throw err;
        }
        // Network failure / timeout / abort — retry if attempts remain.
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt < MAX_RETRIES) {
          await this.backoff(attempt);
          continue;
        }
        throw new ExternalServiceError(this.provider, lastError.message);
      } finally {
        clearTimeout(timer);
      }
    }

    // Unreachable in practice (the final attempt always returns or throws).
    throw lastError ?? new ExternalServiceError(this.provider, "Request failed after retries");
  }

  /** Build an absolute URL from baseUrl + path + query params. */
  private buildUrl(
    path: string,
    query?: Record<string, string | number | boolean | undefined>
  ): string {
    const base = this.creds.baseUrl.replace(/\/+$/, "");
    const rel = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(base + rel);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  /** Parse a successful response body as JSON when applicable. */
  private async parseBody<T>(res: Response): Promise<T> {
    const text = await res.text();
    if (!text) {
      return undefined as T;
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return JSON.parse(text) as T;
    }
    return text as unknown as T;
  }

  /** Read an error response body defensively (truncated). */
  private async safeReadText(res: Response): Promise<string> {
    try {
      const text = await res.text();
      return text.slice(0, 500);
    } catch {
      return "";
    }
  }

  /** Exponential backoff delay. */
  private backoff(attempt: number): Promise<void> {
    const delay = RETRY_BASE_DELAY_MS * 2 ** attempt;
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}
