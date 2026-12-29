import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CART_QUANTITY_DEBOUNCE_MS,
  CART_UX_COPY,
} from "@/core/contracts/cart";

import {
  clampQuantityMin,
  computeDiscountPercent,
  createQuantityDebouncer,
  getEffectiveUnitPrice,
  hasValidDiscount,
  isItemStockClamped,
  isItemUnavailable,
  resolveQuantityAfterError,
} from "./cart-ui-utils";

describe("cart-ui-utils", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("T-FE-03: coalesces rapid quantity edits (2, 3, 4) into a single send with 4", () => {
    const send = vi.fn();
    const debouncer = createQuantityDebouncer(send, CART_QUANTITY_DEBOUNCE_MS);

    debouncer.schedule(2);
    vi.advanceTimersByTime(100);
    debouncer.schedule(3);
    vi.advanceTimersByTime(100);
    debouncer.schedule(4);

    // Still within the 300ms window from the last edit
    vi.advanceTimersByTime(299);
    expect(send).not.toHaveBeenCalled();
    expect(debouncer.hasPending()).toBe(true);

    vi.advanceTimersByTime(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(4);
    expect(debouncer.hasPending()).toBe(false);
  });

  it("cancel prevents a pending debounced send", () => {
    const send = vi.fn();
    const debouncer = createQuantityDebouncer(send, 300);

    debouncer.schedule(5);
    expect(debouncer.hasPending()).toBe(true);

    debouncer.cancel();
    vi.advanceTimersByTime(500);

    expect(send).not.toHaveBeenCalled();
    expect(debouncer.hasPending()).toBe(false);
  });

  it("flush dispatches pending value immediately and clears the timer", () => {
    const send = vi.fn();
    const debouncer = createQuantityDebouncer(send, 300);

    debouncer.schedule(3);
    debouncer.flush();

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(3);

    vi.advanceTimersByTime(500);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("clampQuantityMin enforces integer minimum of 1", () => {
    expect(clampQuantityMin(0)).toBe(1);
    expect(clampQuantityMin(-3)).toBe(1);
    expect(clampQuantityMin(2.9)).toBe(2);
    expect(clampQuantityMin(Number.NaN)).toBe(1);
    expect(clampQuantityMin(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it("T-FE-07: computes valid discounts and effective unit price", () => {
    expect(hasValidDiscount(100_000, 80_000)).toBe(true);
    expect(hasValidDiscount(100_000, 100_000)).toBe(false);
    expect(hasValidDiscount(100_000, 120_000)).toBe(false);
    expect(hasValidDiscount(100_000, null)).toBe(false);
    expect(hasValidDiscount(0, 0)).toBe(false);

    expect(computeDiscountPercent(100_000, 75_000)).toBe(25);
    expect(computeDiscountPercent(100_000, null)).toBe(0);
    expect(computeDiscountPercent(100_000, 100_000)).toBe(0);

    expect(getEffectiveUnitPrice(100_000, 80_000)).toBe(80_000);
    expect(getEffectiveUnitPrice(100_000, null)).toBe(100_000);
    expect(getEffectiveUnitPrice(100_000, 120_000)).toBe(100_000);
  });

  it("T-FE-05: detects unavailable items from status or warningCode", () => {
    expect(
      isItemUnavailable({
        availabilityStatus: "UNAVAILABLE",
        warningCode: null,
      }),
    ).toBe(true);
    expect(
      isItemUnavailable({
        availabilityStatus: "AVAILABLE",
        warningCode: "CART_ITEM_UNAVAILABLE",
      }),
    ).toBe(true);
    expect(
      isItemUnavailable({
        availabilityStatus: "AVAILABLE",
        warningCode: "CART_ITEM_STOCK_CLAMPED",
      }),
    ).toBe(false);
  });

  it("T-INT-03: detects stock-clamped warnings", () => {
    expect(isItemStockClamped({ warningCode: "CART_ITEM_STOCK_CLAMPED" })).toBe(
      true,
    );
    expect(isItemStockClamped({ warningCode: null })).toBe(false);
    expect(isItemStockClamped({ warningCode: "CART_ITEM_UNAVAILABLE" })).toBe(
      false,
    );
  });

  it("T-FE-04: resolves rollback quantity on error to last confirmed value", () => {
    expect(resolveQuantityAfterError(3)).toBe(3);
    expect(resolveQuantityAfterError(0)).toBe(1);
  });

  it("T-FE-08 & T-FE-07: preserves exact Persian UX copy strings", () => {
    expect(CART_UX_COPY.LOADING).toBe(
      "در حال به‌روزرسانی اطلاعات زندهٔ سبد خرید...",
    );
    expect(CART_UX_COPY.EMPTY).toBe("سبد خرید شما خالی است.");
    expect(CART_UX_COPY.EMPTY_CTA).toBe("بازگشت به فروشگاه");
    expect(CART_UX_COPY.UNAVAILABLE_BADGE).toBe("ناموجود");
    expect(CART_UX_COPY.UNAVAILABLE_EXCLUDED).toBe("محاسبه نشده در جمع سبد");
    expect(CART_UX_COPY.CART_ITEM_STOCK_CLAMPED).toBe(
      "موجودی این کالا کاهش یافته و تعداد آن به حداکثر موجودی فعلی تنظیم شد.",
    );
    expect(CART_UX_COPY.CART_ITEM_UNAVAILABLE).toBe(
      "ناموجود — برای ادامهٔ خرید، این کالا را از سبد حذف کنید.",
    );
    expect(CART_UX_COPY.CHECKOUT_BLOCKED_UNAVAILABLE).toBe(
      "تا زمان حذف کالاهای ناموجود، امکان ادامه به پرداخت وجود ندارد.",
    );
  });
});
