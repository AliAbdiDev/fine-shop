import {
  type ProductColorResponse,
  type ProductImageResponse,
} from "@/core/contracts/product/types";
import { type EntityId } from "@/core/types/entities.types";

export type CartAvailabilityStatus = "AVAILABLE" | "UNAVAILABLE";

export type CartItemWarningCode =
  | "CART_ITEM_STOCK_CLAMPED"
  | "CART_ITEM_UNAVAILABLE";

export type CartRootWarningCode =
  | "CART_MERGE_ITEM_SKIPPED"
  | "CART_MERGE_LIMIT_REACHED"
  | "CART_ITEM_STOCK_CLAMPED";

export type CartWarning = {
  code: CartRootWarningCode;
  variantId?: EntityId;
  requestedQuantity?: number;
  stock?: number;
  detail?: Record<string, unknown>;
};

export type CartItemResponse = {
  variantId: EntityId;
  productId: EntityId;
  title: string;
  image: ProductImageResponse | null;
  color: ProductColorResponse | null;
  attributes: Record<string, string>;
  quantity: number;
  basePrice: number;
  discountedPrice: number | null;
  lineTotal: number;
  stock: number;
  availabilityStatus: CartAvailabilityStatus;
  warningCode: CartItemWarningCode | null;
};

export type CartSummaryResponse = {
  distinctItemsCount: number;
  totalQuantity: number;
  subtotalPrice: number;
  totalDiscount: number;
  payableTotal: number;
  hasUnavailableItems: boolean;
  canCheckout: boolean;
};

export type CartSnapshotResponse = {
  items: CartItemResponse[];
  summary: CartSummaryResponse;
  warnings: CartWarning[];
};

export type CartMergeSummary = {
  addedCount: number;
  updatedCount: number;
  skippedUnavailableCount: number;
  skippedLimitCount: number;
};

export type CartMergeResponse = {
  cart: CartSnapshotResponse;
  mergeSummary: CartMergeSummary;
};

export type CartEnvelope<T> = {
  data: T;
  meta: null;
};

/** Outgoing camelCase input for API requests; `transformKeys` converts `variantId` to `variant_id`. */
export type CartItemInput = {
  variantId: EntityId;
  quantity: number;
};

/** Snake-case record strictly for guest `localStorage` persistence. */
export type GuestCartItemRecord = {
  variant_id: EntityId;
  quantity: number;
};

export type GuestCartStorage = {
  items: GuestCartItemRecord[];
  updated_at: string;
};

export const EMPTY_CART_SUMMARY: CartSummaryResponse = {
  distinctItemsCount: 0,
  totalQuantity: 0,
  subtotalPrice: 0,
  totalDiscount: 0,
  payableTotal: 0,
  hasUnavailableItems: false,
  canCheckout: false,
};

export const EMPTY_CART_SNAPSHOT: CartSnapshotResponse = {
  items: [],
  summary: EMPTY_CART_SUMMARY,
  warnings: [],
};
