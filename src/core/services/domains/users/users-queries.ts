"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { type ActivateUserPayload } from "@/core/contracts/user";
import { useAuthSelector } from "@/core/states/auth";

import { activateUser, fetchUsers } from "./users-api";
import { userKeys } from "./users-keys";
import { type ApiError } from "../../configs/fetcher/types/client.types";
import { unwrap } from "../../configs/fetcher/unwrap";
import { type ListParams } from "../../shared/keys";

export function useUsers(params: ListParams) {
  const token = useAuthSelector.useToken();

  return useQuery({
    queryKey: userKeys.list._ctx.page(params).queryKey,
    queryFn: async ({ signal }) =>
      unwrap(await fetchUsers(params, token, { signal })),
    enabled: !!token,
  });
}

export const useActivateUser = () => {
  const token = useAuthSelector.useToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: ActivateUserPayload) =>
      unwrap(await activateUser(payload, token)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.list.queryKey });
    },
    meta: {
      toastMessage: (error) => {
        const apiError = error as ApiError;
        if (apiError.code === "NOT_FOUND") {
          return "کاربر مورد نظر پیدا نشد.";
        }
        return null;
      },
    },
  });
};
