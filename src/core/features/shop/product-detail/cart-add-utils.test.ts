import { describe, expect, it } from "vitest";

import { CART_UX_COPY } from "@/core/contracts/cart";

import {
  resolveAddToCartErrorMessage,
  resolveAddToCartQuantity,
} from "./cart-add-utils";

describe("resolveAddToCartQuantity", () => {
  it("adds default stepper quantity (1) to existing cart quantity instead of overwriting (T-FE-09)", () => {
    const variantId = 101;
    const cartQuantities = new Map<number, number>([[variantId, 2]]);

    expect(resolveAddToCartQuantity(cartQuantities.get(variantId), 1)).toBe(3);
  });

  it("adds selected stepper quantity greater than 1 to existing cart quantity (Q4)", () => {
    expect(resolveAddToCartQuantity(2, 3)).toBe(5);
  });

  it("uses selected quantity when item is absent from cart (0 or undefined)", () => {
    expect(resolveAddToCartQuantity(0, 1)).toBe(1);
    expect(resolveAddToCartQuantity(undefined, 1)).toBe(1);
    expect(resolveAddToCartQuantity(undefined, 4)).toBe(4);
  });

  it("clamps invalid selected quantities to at least +1", () => {
    expect(resolveAddToCartQuantity(2, 0)).toBe(3);
    expect(resolveAddToCartQuantity(2, -1)).toBe(3);
    expect(resolveAddToCartQuantity(undefined, 0)).toBe(1);
    expect(resolveAddToCartQuantity(undefined, -5)).toBe(1);
  });
});

describe("resolveAddToCartErrorMessage", () => {
  it("maps CART_DISTINCT_LIMIT_EXCEEDED to exact UX copy", () => {
    expect(resolveAddToCartErrorMessage("CART_DISTINCT_LIMIT_EXCEEDED")).toBe(
      CART_UX_COPY.CART_DISTINCT_LIMIT_EXCEEDED,
    );
  });

  it("maps CART_ITEM_UNAVAILABLE to exact UX copy", () => {
    expect(resolveAddToCartErrorMessage("CART_ITEM_UNAVAILABLE")).toBe(
      CART_UX_COPY.CART_ITEM_UNAVAILABLE,
    );
  });

  it("falls back to NETWORK_ERROR copy for unknown or missing error codes", () => {
    expect(resolveAddToCartErrorMessage("UNKNOWN_ERROR")).toBe(
      CART_UX_COPY.NETWORK_ERROR,
    );
    expect(resolveAddToCartErrorMessage(undefined)).toBe(
      CART_UX_COPY.NETWORK_ERROR,
    );
  });
});
