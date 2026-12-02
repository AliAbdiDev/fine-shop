import { type EntityId, type Users } from "@/core/types/entities.types";

import { api } from "../../configs/api";
import { type RequestOptions } from "../../configs/fetcher/fetcher.types";
import { type ListParams } from "../../shared/keys";

export function fetchUsers(
  params: ListParams,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.get<undefined, Users>("/account/users/", {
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
  return api.patch<void, void, { isActive: boolean }>(
    `/account/users/${payload.id}/`,
    payload,
    { ...options, token },
  );
}
