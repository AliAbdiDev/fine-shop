import { type SessionStatus } from "./auth-types";

/**
 * Fetches minimal session flags from the local Next.js Route Handler using native `fetch`
 * so it stays decoupled from the backend Django `axiosInstance` baseURL and interceptors.
 */
export async function fetchSessionStatus(
  signal?: AbortSignal,
): Promise<SessionStatus | null> {
  const res = await fetch("/api/auth/session", {
    cache: "no-store",
    signal,
  });

  if (!res.ok) return null;

  return (await res.json()) as SessionStatus;
}
