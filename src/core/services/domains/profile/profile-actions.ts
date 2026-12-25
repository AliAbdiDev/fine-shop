"use server";

import { isNull, isNullOrUndefined, isString } from "@sindresorhus/is";

import { type UserProfile } from "@/core/contracts/user";
import { getCookieValue, setCookie } from "@/core/utils/cookie/serverCookie";

import { cookieOptions } from "../../shared/cookies";

type SafeProfileCookiePatch = Partial<
  Pick<UserProfile, "firstName" | "lastName" | "phoneNumber" | "avatar">
>;

/**
 * Sync only safe, user-editable profile fields into the httpOnly `user-profile` cookie.
 * Never accepts files/FormData or server-owned privilege fields such as `isSuperuser`.
 */
export async function syncProfileCookie(patch: SafeProfileCookiePatch) {
  const token = await getCookieValue("token");
  if (isNullOrUndefined(token)) return;

  const currentProfile = await getCookieValue("user-profile");
  if (!currentProfile) return;

  const nextProfile: UserProfile = { ...currentProfile };

  if (isString(patch.firstName) || isNull(patch.firstName)) {
    nextProfile.firstName = patch.firstName;
  }
  if (isString(patch.lastName) || isNull(patch.lastName)) {
    nextProfile.lastName = patch.lastName;
  }
  if (isString(patch.phoneNumber) || isNull(patch.phoneNumber)) {
    nextProfile.phoneNumber = patch.phoneNumber;
  }
  if (isString(patch.avatar) || isNull(patch.avatar)) {
    nextProfile.avatar = patch.avatar ?? undefined;
  }

  await setCookie({
    name: "user-profile",
    value: nextProfile,
    options: cookieOptions,
  });
}
