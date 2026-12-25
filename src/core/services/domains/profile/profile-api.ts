import { type UserResponse } from "@/core/contracts/user";

import { api } from "../../configs/api";
import { type RequestOptions } from "../../configs/fetcher/fetcher.types";

/** Send profile updates (including optional avatar File) directly from the browser. */
export function updateProfileRequest(
  payload: FormData,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.patch<UserResponse>("/account/profile/", payload, {
    timeout: 30_000,
    ...options,
    token,
  });
}

/** Delete the current user's saved avatar directly on the backend API. */
export function removeAvatarRequest(
  token?: string | null,
  options?: RequestOptions,
) {
  return api.delete<void>("/account/profile/avatar/", {
    ...options,
    token,
  });
}
