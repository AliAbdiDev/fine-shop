import {
  type LoginEmailValues,
  type LoginOtpValues,
  type LoginSuccessEnvelope,
  type SessionStatus,
} from "./auth-types";
import { api } from "../../configs/api";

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

export function sendLoginEmail({ email }: LoginEmailValues) {
  return api.post<LoginSuccessEnvelope>("/account/login/", { email });
}

export function sendLoginOtp({ otp, email }: LoginOtpValues) {
  return api.post<LoginSuccessEnvelope>("/account/otp/", { otp, email });
}

export function logoutRequest(token: string) {
  return api.post("/account/logout/", undefined, { token });
}
