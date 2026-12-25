import { type EntityId, type User } from "@/core/types/entities.types";

import { api } from "../../configs/api";
import { type RequestOptions } from "../../configs/fetcher/fetcher.types";
import { type PaginatedResponse } from "../../configs/fetcher/types/contract.types";
import { type ListParams } from "../../shared/keys";

export function fetchUsers(
  params: ListParams,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.get<PaginatedResponse<User>>("/account/users/", {
    ...options,
    params,
    token,
  });
}

export function activateUser(
  payload: { id: EntityId; isActive: boolean },
  token?: string | null,
  options?: RequestOptions,
) {
  return api.patch<void>(
    `/account/users/${payload.id}/`,
    { isActive: payload.isActive },
    { ...options, token },
  );
}
