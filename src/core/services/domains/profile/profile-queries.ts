"use client";

import { useMutation } from "@tanstack/react-query";

import { resolveAvatarUrl } from "@/core/contracts/user";
import { useAuthSelector } from "@/core/states/auth";

import { syncProfileCookie } from "./profile-actions";
import { removeAvatarRequest, updateProfileRequest } from "./profile-api";
import { unwrap } from "../../configs/fetcher/unwrap";

export function useUpdateProfile(options?: { successMessage?: string }) {
  const token = useAuthSelector.useToken();
  const setUserInfo = useAuthSelector.useSetUserInfo();

  return useMutation({
    mutationFn: async (payload: FormData) =>
      unwrap(await updateProfileRequest(payload, token)),
    onSuccess: async (res) => {
      if (!res.data) return;

      setUserInfo(res.data);

      await syncProfileCookie({
        firstName: res.data.firstName,
        lastName: res.data.lastName,
        phoneNumber: res.data.phoneNumber,
        avatar: resolveAvatarUrl(res.data.avatar) ?? null,
      });
    },
    meta: options?.successMessage
      ? { successToast: options.successMessage }
      : undefined,
  });
}

export function useRemoveAvatar() {
  const token = useAuthSelector.useToken();
  const userInfo = useAuthSelector.useUserInfo();
  const setUserInfo = useAuthSelector.useSetUserInfo();

  return useMutation({
    mutationFn: async () => unwrap(await removeAvatarRequest(token)),
    onSuccess: async () => {
      if (userInfo) {
        setUserInfo({ ...userInfo, avatar: undefined });
      }

      await syncProfileCookie({ avatar: null });
    },
    meta: {
      successToast: "تصویر پروفایل با موفقیت حذف شد",
    },
  });
}
