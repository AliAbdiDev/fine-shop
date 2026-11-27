'use server'

import { isNullOrUndefined } from "@sindresorhus/is";

import { type User } from "@/core/types/entities.types";
import { getCookieValue, setCookie } from "@/core/utils/cookie/serverCookie";

import { api } from "../../configs/api";
import { cookieOptions } from "../misc-utils";

export async function updateProfile({ data }: { data: FormData }) {
    const token = await getCookieValue('token')

    if (isNullOrUndefined(token)) return null;
    const r = await api.patch<User>("/account/profile/", data, { token, timeout: 30_000, });
    if (r.ok && r.data) {
        await setCookie({
            name: "user-profile",
            value: r.data,
            options: cookieOptions,
        });
    }
    return r
}


export async function removeAvatar() {
    const token = await getCookieValue('token')
    if (isNullOrUndefined(token)) return null;
    const r = await api.delete("/account/profile/avatar/", { token });
    if (r.ok) {
        const currentProfile = await getCookieValue("user-profile");
        if (currentProfile) {
            await setCookie({
                name: "user-profile",
                value: { ...currentProfile, avatar: undefined },
                options: cookieOptions,
            });
        }
    }
    return r
}

