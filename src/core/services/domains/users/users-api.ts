import {
  type ActivateUserPayload,
  type UserResponse,
} from "@/core/contracts/user";

import { api } from "../../configs/api";
import { type RequestOptions } from "../../configs/fetcher/fetcher.types";
import { type PaginatedResponse } from "../../configs/fetcher/types/contract.types";
import { type ListParams } from "../../shared/keys";

export function fetchUsers(
  params: ListParams,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.get<PaginatedResponse<UserResponse>>("/account/users/", {
    ...options,
    params,
    token,
  });
}

export function activateUser(
  payload: ActivateUserPayload,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.patch<void>(
    `/account/users/${payload.id}/`,
    { isActive: payload.isActive },
    { ...options, token },
  );
}
