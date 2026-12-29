import { describe, expect, it } from "vitest";

import {
  CART_UX_COPY,
  type CartMergeResponse,
  EMPTY_CART_SUMMARY,
} from "@/core/contracts/cart";

import {
  classifyMergeNotifications,
  computeHeaderTotalQuantity,
  computeNextCartQuantity,
  shouldClearGuestCartAfterMerge,
  shouldTriggerAutoMerge,
} from "./cart-sync-utils";

function createMergeResponse(
  overrides: Partial<CartMergeResponse["mergeSummary"]> = {},
  warningCodes: CartMergeResponse["cart"]["warnings"] = [],
): CartMergeResponse {
  return {
    cart: {
      items: [],
      summary: EMPTY_CART_SUMMARY,
      warnings: warningCodes,
    },
    mergeSummary: {
      addedCount: 0,
      updatedCount: 0,
      skippedUnavailableCount: 0,
      skippedLimitCount: 0,
      ...overrides,
    },
  };
}

describe("cart-sync-utils", () => {
  describe("classifyMergeNotifications", () => {
    it("returns success toast for a clean merge", () => {
      const response = createMergeResponse({ addedCount: 2, updatedCount: 1 });

      expect(classifyMergeNotifications(response)).toEqual([
        { variant: "success", message: CART_UX_COPY.CART_MERGE_SUCCESS },
      ]);
    });

    it("returns unavailable warning when items are skipped", () => {
      const response = createMergeResponse({ skippedUnavailableCount: 1 });

      expect(classifyMergeNotifications(response)).toEqual([
        { variant: "warning", message: CART_UX_COPY.CART_MERGE_ITEM_SKIPPED },
      ]);
    });

    it("returns unavailable warning from root warning codes even if count is zero", () => {
      const response = createMergeResponse({}, [
        { code: "CART_MERGE_ITEM_SKIPPED" },
      ]);

      expect(classifyMergeNotifications(response)).toEqual([
        { variant: "warning", message: CART_UX_COPY.CART_MERGE_ITEM_SKIPPED },
      ]);
    });

    it("returns limit warning when distinct cap is reached", () => {
      const response = createMergeResponse({ skippedLimitCount: 3 });

      expect(classifyMergeNotifications(response)).toEqual([
        { variant: "warning", message: CART_UX_COPY.CART_MERGE_LIMIT_REACHED },
      ]);
    });

    it("returns success and both warnings for a partial merge", () => {
      const response = createMergeResponse(
        {
          addedCount: 1,
          skippedUnavailableCount: 1,
          skippedLimitCount: 2,
        },
        [{ code: "CART_MERGE_LIMIT_REACHED" }],
      );

      expect(classifyMergeNotifications(response)).toEqual([
        { variant: "success", message: CART_UX_COPY.CART_MERGE_SUCCESS },
        { variant: "warning", message: CART_UX_COPY.CART_MERGE_ITEM_SKIPPED },
        { variant: "warning", message: CART_UX_COPY.CART_MERGE_LIMIT_REACHED },
      ]);
    });

    it("returns empty array when nothing changed and there are no warnings", () => {
      const response = createMergeResponse();

      expect(classifyMergeNotifications(response)).toEqual([]);
    });
  });

  describe("shouldClearGuestCartAfterMerge", () => {
    it("clears localStorage only when merge succeeds", () => {
      expect(shouldClearGuestCartAfterMerge(true)).toBe(true);
      expect(shouldClearGuestCartAfterMerge(false)).toBe(false);
    });
  });

  describe("shouldTriggerAutoMerge", () => {
    it("returns true when signed in with guest items and no prior or active merge", () => {
      expect(
        shouldTriggerAutoMerge({
          isSignedIn: true,
          hasMergedThisSession: false,
          isMerging: false,
          guestItemCount: 2,
        }),
      ).toBe(true);
    });

    it("prevents duplicate calls once merged or while in flight", () => {
      expect(
        shouldTriggerAutoMerge({
          isSignedIn: true,
          hasMergedThisSession: true,
          isMerging: false,
          guestItemCount: 2,
        }),
      ).toBe(false);
      expect(
        shouldTriggerAutoMerge({
          isSignedIn: true,
          hasMergedThisSession: false,
          isMerging: true,
          guestItemCount: 2,
        }),
      ).toBe(false);
    });

    it("skips merge when signed out or guest cart is empty", () => {
      expect(
        shouldTriggerAutoMerge({
          isSignedIn: false,
          hasMergedThisSession: false,
          isMerging: false,
          guestItemCount: 2,
        }),
      ).toBe(false);
      expect(
        shouldTriggerAutoMerge({
          isSignedIn: true,
          hasMergedThisSession: false,
          isMerging: false,
          guestItemCount: 0,
        }),
      ).toBe(false);
    });
  });

  describe("computeHeaderTotalQuantity", () => {
    it("uses server total quantity for signed-in users", () => {
      expect(
        computeHeaderTotalQuantity({
          isSignedIn: true,
          serverTotalQuantity: 5,
          previewTotalQuantity: 9,
          guestTotalQuantity: 3,
        }),
      ).toBe(5);
      expect(
        computeHeaderTotalQuantity({
          isSignedIn: true,
          serverTotalQuantity: undefined,
          previewTotalQuantity: 9,
          guestTotalQuantity: 3,
        }),
      ).toBe(0);
    });

    it("prefers reconciled preview total over local guest sum when available", () => {
      expect(
        computeHeaderTotalQuantity({
          isSignedIn: false,
          serverTotalQuantity: 10,
          previewTotalQuantity: 4,
          guestTotalQuantity: 7,
        }),
      ).toBe(4);
      expect(
        computeHeaderTotalQuantity({
          isSignedIn: false,
          serverTotalQuantity: 10,
          previewTotalQuantity: null,
          guestTotalQuantity: 7,
        }),
      ).toBe(7);
    });
  });

  describe("computeNextCartQuantity", () => {
    it("handles absent and existing quantities with a floor of 1", () => {
      expect(computeNextCartQuantity(undefined, 1)).toBe(1);
      expect(computeNextCartQuantity(2, 1)).toBe(3);
      expect(computeNextCartQuantity(2, 3)).toBe(5);
      expect(computeNextCartQuantity(undefined, 0)).toBe(1);
      expect(computeNextCartQuantity(1, -5)).toBe(1);
    });
  });
});
