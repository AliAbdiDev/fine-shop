import { isObject, isString } from "@sindresorhus/is";

import { formatPhone, toFormData } from "@/core/utils/helpers";

import { type UserFormValues } from "./schema";
import { type UserProfile } from "./types";

/** Resolve backend avatar value (URL string or image object) into a URL string. */
export function resolveAvatarUrl(avatar: unknown): string | undefined {
  if (isString(avatar)) return avatar || undefined;
  if (avatar && isObject(avatar) && "url" in avatar) {
    const url = (avatar as { url?: unknown }).url;
    return isString(url) && url.trim() ? url : undefined;
  }
  return undefined;
}

/** Map stored/API user profile fields into form default values. */
export function userProfileToForm(
  userInfo?: UserProfile | null,
): UserFormValues {
  return {
    firstName: userInfo?.firstName ?? "",
    lastName: userInfo?.lastName ?? "",
    phoneNumber: formatPhone(userInfo?.phoneNumber),
    avatar: resolveAvatarUrl(userInfo?.avatar) ?? null,
  };
}

/** Serialize validated profile form values into multipart FormData for PATCH /account/profile/. */
export function userFormToUpdatePayload(values: UserFormValues): FormData {
  return toFormData(values, { fileKeys: ["avatar"] });
}
