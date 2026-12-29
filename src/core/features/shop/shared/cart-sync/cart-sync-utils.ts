import { isNumber } from "@sindresorhus/is";

import {
  CART_UX_COPY,
  type CartMergeResponse,
} from "@/core/contracts/cart";

export type CartMergeToastVariant = "success" | "warning" | "info" | "error";

export type CartMergeToastPlanItem = {
  variant: CartMergeToastVariant;
  message: string;
};

export type CartMergeToastPlan = CartMergeToastPlanItem[];

export type ShouldTriggerAutoMergeParams = {
  isSignedIn: boolean;
  hasMergedThisSession: boolean;
  isMerging: boolean;
  guestItemCount: number;
};

export type ComputeHeaderTotalQuantityParams = {
  isSignedIn: boolean;
  serverTotalQuantity: number | undefined;
  previewTotalQuantity: number | null;
  guestTotalQuantity: number;
};

/**
 * Maps a cart merge response to user-facing toast notifications.
 * Emits both success and warning entries on partial merges so the user
 * sees what succeeded and what was skipped.
 */
export function classifyMergeNotifications(
  response: CartMergeResponse,
): CartMergeToastPlan {
  const { mergeSummary, cart } = response;
  const warningCodes = new Set(cart.warnings.map((warning) => warning.code));
  const plan: CartMergeToastPlan = [];

  const hasAddedOrUpdated =
    mergeSummary.addedCount > 0 || mergeSummary.updatedCount > 0;
  const hasSkippedUnavailable =
    mergeSummary.skippedUnavailableCount > 0 ||
    warningCodes.has("CART_MERGE_ITEM_SKIPPED");
  const hasSkippedLimit =
    mergeSummary.skippedLimitCount > 0 ||
    warningCodes.has("CART_MERGE_LIMIT_REACHED");

  if (hasAddedOrUpdated) {
    plan.push({
      variant: "success",
      message: CART_UX_COPY.CART_MERGE_SUCCESS,
    });
  }

  if (hasSkippedUnavailable) {
    plan.push({
      variant: "warning",
      message: CART_UX_COPY.CART_MERGE_ITEM_SKIPPED,
    });
  }

  if (hasSkippedLimit) {
    plan.push({
      variant: "warning",
      message: CART_UX_COPY.CART_MERGE_LIMIT_REACHED,
    });
  }

  return plan;
}

/**
 * Guest localStorage must only be cleared after the merge request succeeds.
 */
export function shouldClearGuestCartAfterMerge(
  mergeSucceeded: boolean,
): boolean {
  return mergeSucceeded === true;
}

/**
 * Single-flight guard preventing duplicate or unnecessary auto-merge requests.
 */
export function shouldTriggerAutoMerge({
  isSignedIn,
  hasMergedThisSession,
  isMerging,
  guestItemCount,
}: ShouldTriggerAutoMergeParams): boolean {
  return (
    isSignedIn &&
    !hasMergedThisSession &&
    !isMerging &&
    guestItemCount > 0
  );
}

/**
 * Computes the header cart badge total for both signed-in and guest sessions.
 * Guest sessions prefer the reconciled live preview total when available.
 */
export function computeHeaderTotalQuantity({
  isSignedIn,
  serverTotalQuantity,
  previewTotalQuantity,
  guestTotalQuantity,
}: ComputeHeaderTotalQuantityParams): number {
  if (isSignedIn) {
    return isNumber(serverTotalQuantity) ? serverTotalQuantity : 0;
  }

  return isNumber(previewTotalQuantity)
    ? previewTotalQuantity
    : guestTotalQuantity;
}

/**
 * Computes the next quantity for additive PDP add-to-cart actions (min 1).
 */
export function computeNextCartQuantity(
  currentQuantity: number | undefined,
  delta: number,
): number {
  const base =
    isNumber(currentQuantity) && currentQuantity > 0 ? currentQuantity : 0;
  return Math.max(1, base + delta);
}
