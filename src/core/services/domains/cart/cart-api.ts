import { isPlainObject } from "@sindresorhus/is";

import {
  type CartEnvelope,
  type CartItemInput,
  type CartMergeResponse,
  type CartSnapshotResponse,
} from "@/core/contracts/cart";
import { type EntityId } from "@/core/types/entities.types";

import { api } from "../../configs/api";
import {
  type DeleteRequestOptions,
  type RequestOptions,
} from "../../configs/fetcher/fetcher.types";

const ATTRIBUTE_PRESERVE_KEYS = ["attributes"] as const;

function withPreservedAttributes<
  T extends { preserveTransformKeys?: readonly string[] },
>(options?: T): readonly string[] {
  const callerKeys = options?.preserveTransformKeys;
  if (!callerKeys || callerKeys.length === 0) return ATTRIBUTE_PRESERVE_KEYS;
  return Array.from(new Set([...ATTRIBUTE_PRESERVE_KEYS, ...callerKeys]));
}

export function unwrapCartEnvelope<T>(envelope: CartEnvelope<T>): T {
  if (isPlainObject(envelope) && "data" in envelope) {
    return envelope.data;
  }
  return envelope as unknown as T;
}

export function previewCart(items: CartItemInput[], options?: RequestOptions) {
  return api.post<CartEnvelope<CartSnapshotResponse>>(
    "/cart/preview/",
    { items },
    {
      ...options,
      preserveTransformKeys: withPreservedAttributes(options),
    },
  );
}

export function fetchCart(token?: string | null, options?: RequestOptions) {
  return api.get<CartEnvelope<CartSnapshotResponse>>("/cart/", {
    ...options,
    preserveTransformKeys: withPreservedAttributes(options),
    token,
  });
}

export function setCartItemQuantity(
  variantId: EntityId,
  quantity: number,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.put<CartEnvelope<CartSnapshotResponse>>(
    `/cart/items/${variantId}/`,
    { quantity },
    {
      ...options,
      preserveTransformKeys: withPreservedAttributes(options),
      token,
    },
  );
}

export function deleteCartItem(
  variantId: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<CartEnvelope<CartSnapshotResponse>>(
    `/cart/items/${variantId}/`,
    {
      ...options,
      preserveTransformKeys: withPreservedAttributes(options),
      token,
    },
  );
}

export function mergeCart(
  items: CartItemInput[],
  token?: string | null,
  options?: RequestOptions,
) {
  return api.post<CartEnvelope<CartMergeResponse>>(
    "/cart/merge/",
    { items },
    {
      ...options,
      preserveTransformKeys: withPreservedAttributes(options),
      token,
    },
  );
}
