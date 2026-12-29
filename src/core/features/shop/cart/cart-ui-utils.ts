import { isNullOrUndefined, isNumber } from "@sindresorhus/is";

import {
  CART_QUANTITY_DEBOUNCE_MS,
  type CartItemResponse,
} from "@/core/contracts/cart";

export type QuantityDebouncer = {
  schedule: (quantity: number) => void;
  flush: () => void;
  cancel: () => void;
  hasPending: () => boolean;
};

/**
 * Ensures a cart item quantity is an integer of at least 1.
 */
export function clampQuantityMin(quantity: number): number {
  if (!isNumber(quantity) || !Number.isFinite(quantity)) {
    return 1;
  }

  return Math.max(1, Math.trunc(quantity));
}

/**
 * Checks whether a discounted price is strictly lower than a positive base price.
 */
export function hasValidDiscount(
  basePrice: number,
  discountedPrice: number | null,
): boolean {
  if (isNullOrUndefined(discountedPrice) || !isNumber(discountedPrice)) {
    return false;
  }

  if (!isNumber(basePrice) || basePrice <= 0) {
    return false;
  }

  return discountedPrice >= 0 && discountedPrice < basePrice;
}

/**
 * Computes the rounded integer discount percentage from base and discounted prices.
 */
export function computeDiscountPercent(
  basePrice: number,
  discountedPrice: number | null,
): number {
  if (!hasValidDiscount(basePrice, discountedPrice) || isNullOrUndefined(discountedPrice)) {
    return 0;
  }

  return Math.round(((basePrice - discountedPrice) / basePrice) * 100);
}

/**
 * Returns the active unit price for display, preferring a valid discounted price.
 */
export function getEffectiveUnitPrice(
  basePrice: number,
  discountedPrice: number | null,
): number {
  if (hasValidDiscount(basePrice, discountedPrice) && !isNullOrUndefined(discountedPrice)) {
    return discountedPrice;
  }

  return basePrice;
}

/**
 * Determines whether a cart row must be locked as unavailable.
 */
export function isItemUnavailable(
  item: Pick<CartItemResponse, "availabilityStatus" | "warningCode">,
): boolean {
  return (
    item.availabilityStatus === "UNAVAILABLE" ||
    item.warningCode === "CART_ITEM_UNAVAILABLE"
  );
}

/**
 * Determines whether a cart row has a stock-clamped warning from the server.
 */
export function isItemStockClamped(
  item: Pick<CartItemResponse, "warningCode">,
): boolean {
  return item.warningCode === "CART_ITEM_STOCK_CLAMPED";
}

/**
 * Resolves the quantity to display after a failed update mutation.
 */
export function resolveQuantityAfterError(
  lastConfirmedQuantity: number,
): number {
  return clampQuantityMin(lastConfirmedQuantity);
}

/**
 * Coalesces rapid quantity edits into a single callback with the final value.
 */
export function createQuantityDebouncer(
  send: (finalQuantity: number) => void,
  delayMs: number = CART_QUANTITY_DEBOUNCE_MS,
): QuantityDebouncer {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let pendingQuantity: number | null = null;

  const clearTimer = () => {
    if (!isNullOrUndefined(timerId)) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const flush = () => {
    if (isNullOrUndefined(pendingQuantity)) {
      clearTimer();
      return;
    }

    const finalQuantity = pendingQuantity;
    pendingQuantity = null;
    clearTimer();
    send(finalQuantity);
  };

  const schedule = (quantity: number) => {
    pendingQuantity = quantity;
    clearTimer();
    timerId = setTimeout(flush, delayMs);
  };

  const cancel = () => {
    clearTimer();
    pendingQuantity = null;
  };

  const hasPending = () => !isNullOrUndefined(pendingQuantity);

  return {
    schedule,
    flush,
    cancel,
    hasPending,
  };
}
