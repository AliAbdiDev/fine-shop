"use server";

import { isEmptyString, isNullOrUndefined } from "@sindresorhus/is";

import {
  type CartEnvelope,
  type CartItemInput,
  type CartMergeResponse,
  type CartSnapshotResponse,
} from "@/core/contracts/cart";
import { ERROR_MESSAGES } from "@/core/services/error-messages";
import { type EntityId } from "@/core/types/entities.types";
import { getCookieValue } from "@/core/utils/cookie/serverCookie";

import {
  deleteCartItem,
  fetchCart,
  mergeCart,
  setCartItemQuantity,
  unwrapCartEnvelope,
} from "./cart-api";
import {
  type ApiFailure,
  type ApiResult,
} from "../../configs/fetcher/types/client.types";

function buildAuthRequiredFailure(): ApiFailure {
  return {
    ok: false,
    status: 401,
    statusText: "Unauthorized",
    error: {
      code: "AUTH_REQUIRED",
      status: 401,
      message: ERROR_MESSAGES.AUTH_REQUIRED,
      details: null,
      raw: null,
    },
  };
}

function unwrapActionEnvelope<T>(
  res: ApiResult<CartEnvelope<T>>,
): ApiResult<T> {
  if (!res.ok) return res;

  return {
    ...res,
    data: unwrapCartEnvelope(res.data),
  };
}

async function readAuthToken(): Promise<string | null> {
  const token = await getCookieValue("token");
  if (isNullOrUndefined(token) || isEmptyString(token)) {
    return null;
  }
  return token;
}

export async function actionGetCart(): Promise<
  ApiResult<CartSnapshotResponse>
> {
  const token = await readAuthToken();
  if (!token) return buildAuthRequiredFailure();

  return unwrapActionEnvelope(await fetchCart(token));
}

export async function actionSetCartItemQuantity(
  variantId: EntityId,
  quantity: number,
): Promise<ApiResult<CartSnapshotResponse>> {
  const token = await readAuthToken();
  if (!token) return buildAuthRequiredFailure();

  return unwrapActionEnvelope(
    await setCartItemQuantity(variantId, quantity, token),
  );
}

export async function actionDeleteCartItem(
  variantId: EntityId,
): Promise<ApiResult<CartSnapshotResponse>> {
  const token = await readAuthToken();
  if (!token) return buildAuthRequiredFailure();

  return unwrapActionEnvelope(await deleteCartItem(variantId, token));
}

export async function actionMergeCart(
  items: CartItemInput[],
): Promise<ApiResult<CartMergeResponse>> {
  const token = await readAuthToken();
  if (!token) return buildAuthRequiredFailure();

  return unwrapActionEnvelope(await mergeCart(items, token));
}
