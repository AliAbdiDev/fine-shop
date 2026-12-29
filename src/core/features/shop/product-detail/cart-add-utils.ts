import { isNumber } from "@sindresorhus/is";

import { CART_UX_COPY } from "@/core/contracts/cart";

export function resolveAddToCartQuantity(
  currentQuantity: number | undefined,
  selectedQuantity: number,
): number {
  const safeCurrent =
    isNumber(currentQuantity) && Number.isFinite(currentQuantity)
      ? Math.max(0, Math.trunc(currentQuantity))
      : 0;
  const safeSelected =
    isNumber(selectedQuantity) && Number.isFinite(selectedQuantity)
      ? Math.max(1, Math.trunc(selectedQuantity))
      : 1;

  return safeCurrent + safeSelected;
}

export function resolveAddToCartErrorMessage(code: string | undefined): string {
  switch (code) {
    case "CART_DISTINCT_LIMIT_EXCEEDED":
      return CART_UX_COPY.CART_DISTINCT_LIMIT_EXCEEDED;
    case "CART_ITEM_UNAVAILABLE":
      return CART_UX_COPY.CART_ITEM_UNAVAILABLE;
    default:
      return CART_UX_COPY.NETWORK_ERROR;
  }
}
