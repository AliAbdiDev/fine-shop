"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchSessionStatus } from "./auth-api";
import { authKeys } from "./auth-keys";

export type SessionStatusQueryOptions = {
  enabled?: boolean;
};

/**
 * Fetches live session flags without caching stale data across mounts or unmounts.
 */
export function useSessionStatus({
  enabled = true,
}: SessionStatusQueryOptions = {}) {
  return useQuery({
    queryKey: authKeys.sessionStatus.queryKey,
    queryFn: ({ signal }) => fetchSessionStatus(signal),
    enabled,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: false,
  });
}
