"use client";

import { useEffect, useRef } from "react";

import { notify } from "@/core/components/custom/notify";
import { useMergeCartMutation } from "@/core/services/domains/cart/cart-queries";
import {
  readGuestCart,
  subscribeGuestCartCrossTab,
  toCartItemInputs,
  useGuestCartStore,
} from "@/core/states/cart";

import {
  classifyMergeNotifications,
  shouldClearGuestCartAfterMerge,
  shouldTriggerAutoMerge,
} from "./cart-sync-utils";
import { useCartSessionStatus } from "./useCartController";

const DEV_MOCK_SEED_FLAG = "fine-shop-cart-mock-seeded";
const DEV_MOCK_SEED_ITEMS = [
  { variantId: 301, quantity: 1 }, // Unavailable item
  { variantId: 201, quantity: 5 }, // Stock-clamped item (stock is 3)
  { variantId: 102, quantity: 1 }, // Second variant of product 10 (no discount)
  { variantId: 101, quantity: 2 }, // Discounted first variant of product 10
] as const;

function seedDevMockGuestCartIfEmpty() {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_API_MOCKING !== "true" ||
    typeof window === "undefined"
  ) {
    return;
  }

  const store = useGuestCartStore.getState();
  if (store.items.length > 0 || store.wasExpired) {
    return;
  }

  try {
    if (window.sessionStorage.getItem(DEV_MOCK_SEED_FLAG) === "true") {
      return;
    }
    window.sessionStorage.setItem(DEV_MOCK_SEED_FLAG, "true");
  } catch {
    return;
  }

  for (const item of DEV_MOCK_SEED_ITEMS) {
    store.setItemQuantity(item.variantId, item.quantity);
  }
}

/**
 * Coordinates guest cart hydration, cross-tab storage sync, and silent
 * single-flight auto-merge after sign-in without rendering any UI.
 */
export function CartAuthSync() {
  const { isSignedIn, isSessionLoading } = useCartSessionStatus();
  const { mutateAsync: mergeCart } = useMergeCartMutation();

  const hasAttemptedMergeRef = useRef(false);
  const isMergingRef = useRef(false);

  useEffect(() => {
    return subscribeGuestCartCrossTab();
  }, []);

  useEffect(() => {
    if (isSessionLoading) {
      return;
    }

    const store = useGuestCartStore.getState();

    if (!isSignedIn) {
      // Allow auto-merge again if the user signs back in during this session.
      hasAttemptedMergeRef.current = false;
      store.setGuestMode(true);
      store.hydrateFromStorage();
      seedDevMockGuestCartIfEmpty();
      return;
    }

    store.setGuestMode(false);

    const guestItems = readGuestCart().items;
    if (
      !shouldTriggerAutoMerge({
        isSignedIn: true,
        hasMergedThisSession: hasAttemptedMergeRef.current,
        isMerging: isMergingRef.current,
        guestItemCount: guestItems.length,
      })
    ) {
      return;
    }

    hasAttemptedMergeRef.current = true;
    isMergingRef.current = true;

    void mergeCart(toCartItemInputs(guestItems))
      .then((result) => {
        if (shouldClearGuestCartAfterMerge(true)) {
          useGuestCartStore.getState().clear();
        }

        const toastPlan = classifyMergeNotifications(result);
        for (const item of toastPlan) {
          notify[item.variant](item.message);
        }
      })
      .catch((error: unknown) => {
        // Keep localStorage untouched on failure so no guest items are lost.
        notify.error(error);
      })
      .finally(() => {
        isMergingRef.current = false;
      });
  }, [isSessionLoading, isSignedIn, mergeCart]);

  return null;
}
