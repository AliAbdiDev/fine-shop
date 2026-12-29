export {
  classifyMergeNotifications,
  computeHeaderTotalQuantity,
  computeNextCartQuantity,
  shouldClearGuestCartAfterMerge,
  shouldTriggerAutoMerge,
  type CartMergeToastPlan,
  type CartMergeToastPlanItem,
  type CartMergeToastVariant,
  type ComputeHeaderTotalQuantityParams,
  type ShouldTriggerAutoMergeParams,
} from "./cart-sync-utils";
export { CartAuthSync } from "./CartAuthSync";
export {
  useCartController,
  useCartSessionStatus,
  type CartControllerOptions,
  type CartControllerValue,
  type CartMutationResult,
  type CartRemoveResult,
} from "./useCartController";
