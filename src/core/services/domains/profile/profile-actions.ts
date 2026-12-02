"use server";

import { isNullOrUndefined } from "@sindresorhus/is";

import { type User } from "@/core/types/entities.types";
import { getCookieValue, setCookie } from "@/core/utils/cookie/serverCookie";

import { api } from "../../configs/api";
import { cookieOptions } from "../../shared/cookies";

export async function updateProfile({ data }: { data: FormData }) {
  const token = await getCookieValue("token");

  if (isNullOrUndefined(token)) return null;
  const res = await api.patch<User>("/account/profile/", data, {
    token,
    timeout: 30_000,
  });
  if (res.ok && res.data) {
    await setCookie({
      name: "user-profile",
      value: res.data,
      options: cookieOptions,
    });
  }
  return res;
}

export async function removeAvatar() {
  const token = await getCookieValue("token");
  if (isNullOrUndefined(token)) return null;
  const res = await api.delete("/account/profile/avatar/", { token });
  if (res.ok) {
    const currentProfile = await getCookieValue("user-profile");
    if (currentProfile) {
      await setCookie({
        name: "user-profile",
        value: { ...currentProfile, avatar: undefined },
        options: cookieOptions,
      });
    }
  }
  return res;
}
