"use client";

/**
 * Generic data fetching hook using ky + React state.
 *
 * Lightweight alternative to React Query — sufficient for Phase 2.
 * Can be replaced with TanStack Query in a future phase if needed.
 */

import { useState, useEffect, useCallback } from "react";
import { api, ApiRequestError } from "@/lib/api-client";

interface UseApiResult<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  refetch: () => void;
}

/**
 * Fetch data from the backend API on mount and when deps change.
 *
 * @param path    - API path relative to /api/ (e.g., "modules?category=persona").
 * @param deps    - Dependency array to re-trigger fetch.
 * @param enabled - Whether the fetch should run (default: true).
 */
export function useApi<T>(
  path: string,
  deps: unknown[] = [],
  enabled = true
): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchData = useCallback(async () => {
    if (!enabled) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await api.get(path).json<T>();
      setData(result);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, enabled, ...deps]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, error, isLoading, refetch: fetchData };
}
