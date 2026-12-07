"use server";

import { type Route } from "next";

import { redirect } from "next/navigation";

import { isNullOrUndefined } from "@sindresorhus/is";

import { ROLE_HOME } from "@/core/constants/misc";
import {
  deleteCookie,
  getCookieValue,
  setCookie,
} from "@/core/utils/cookie/serverCookie";

import {
  type LoginEmailValues,
  type LoginOtpValues,
  type LoginSuccessEnvelope,
} from "./auth-types";
import { api } from "../../configs/api";
import { type ApiResult } from "../../configs/fetcher/types/client.types";
import { cookieOptions } from "../../shared/cookies";

export const getTokenFromCookie = async () => {
  return await getCookieValue("token");
};

export async function actionSendLoginEmail({
  email,
}: LoginEmailValues): Promise<ApiResult<LoginSuccessEnvelope>> {
  const res = await api.post<LoginSuccessEnvelope>("/account/login/", {
    email,
  });

  if (!res.ok) return res;

  const params = new URLSearchParams({ email });
  redirect(("/signin/verify?" + params.toString()) as Route);
}

export async function actionSendLoginOtpAction({
  otp,
  email,
}: LoginOtpValues): Promise<ApiResult<LoginSuccessEnvelope>> {
  const res = await api.post<LoginSuccessEnvelope>("/account/otp/", {
    otp,
    email,
  });

  if (!res.ok) return res;

  const user = res.data?.data?.user;
  if (user) {
    await setCookie({
      name: "user-profile",
      value: user,
      options: cookieOptions,
    });
  } else if (res.data?.token) {
    // Clear any stale profile cookie so an earlier session cannot leak privileges.
    await deleteCookie("user-profile");
  }

  if (res.data?.token) {
    await setCookie({
      name: "token",
      value: res.data.token,
      options: cookieOptions,
    });

    const finalRedirectPath =
      ROLE_HOME[user?.isSuperuser ? "admin" : "buyer"];
    redirect(finalRedirectPath as Route, "replace");
  }

  return res;
}

export const actionLogout = async () => {
  const token = await getCookieValue("token");
  if (isNullOrUndefined(token)) return;
  const res = await api.post("/account/logout/", undefined, { token });

  if (res.ok || res.status === 401) {
    await deleteCookie("token");
    await deleteCookie("user-profile");

    redirect("/", "replace");
  }
  return res;
};
