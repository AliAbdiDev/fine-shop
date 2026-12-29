import {
  isArray,
  isEmptyString,
  isNull,
  isNumber,
  isPlainObject,
  isPositiveInteger,
  isString,
  isUndefined,
} from "@sindresorhus/is";
import { createSelectorHooks } from "auto-zustand-selectors-hook";
import { createStore } from "zustand";

import {
  CART_STORAGE_KEY,
  GUEST_CART_TTL_MS,
  MAX_DISTINCT_CART_ITEMS,
} from "@/core/contracts/cart/constants";
import { guestCartStorageSchema } from "@/core/contracts/cart/schema";
import {
  type CartItemInput,
  type GuestCartItemRecord,
  type GuestCartStorage,
} from "@/core/contracts/cart/types";
import { type EntityId } from "@/core/types/entities.types";

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface GuestCartReadResult {
  items: GuestCartItemRecord[];
  updatedAt: string | null;
  wasExpired: boolean;
}

export type GuestCartMutationErrorCode =
  | "CART_DISTINCT_LIMIT_EXCEEDED"
  | "VALIDATION_ERROR";

export type GuestCartUpsertResult =
  | { ok: true; items: GuestCartItemRecord[] }
  | { ok: false; code: GuestCartMutationErrorCode };

export type GuestCartStoreActionResult =
  | { ok: true }
  | { ok: false; code: GuestCartMutationErrorCode };

export interface GuestCartState {
  items: GuestCartItemRecord[];
  updatedAt: string | null;
  isHydrated: boolean;
  wasExpired: boolean;
  previewTotalQuantity: number | null;
  isGuestMode: boolean;
  hydrateFromStorage: () => void;
  setItemQuantity: (
    variantId: EntityId,
    quantity: number
  ) => GuestCartStoreActionResult;
  removeItem: (variantId: EntityId) => void;
  clear: () => void;
  dismissExpired: () => void;
  setPreviewTotalQuantity: (count: number | null) => void;
  setGuestMode: (isGuest: boolean) => void;
  handleStorageEvent: (event: StorageEvent) => void;
}

const EMPTY_GUEST_CART_READ: GuestCartReadResult = {
  items: [],
  updatedAt: null,
  wasExpired: false,
};

function getDefaultStorage(): StorageLike | undefined {
  try {
    if (isUndefined(globalThis.window)) {
      return undefined;
    }
    return globalThis.window.localStorage;
  } catch {
    return undefined;
  }
}

function toLightweightItems(
  items: GuestCartItemRecord[]
): GuestCartItemRecord[] {
  return items.map((item) => ({
    variant_id: item.variant_id,
    quantity: item.quantity,
  }));
}

type ParsedGuestCartPayload =
  | { status: "ok"; items: GuestCartItemRecord[]; updatedAt: string }
  | { status: "expired" }
  | { status: "invalid" };

const GUEST_CART_ROOT_KEYS = new Set(["items", "updated_at"]);
const GUEST_CART_ITEM_KEYS = new Set(["variant_id", "quantity"]);

function hasOnlyKeys(
  value: unknown,
  allowedKeys: ReadonlySet<string>
): boolean {
  if (!isPlainObject(value)) {
    return false;
  }

  return Object.keys(value).every((key) => allowedKeys.has(key));
}

function parseGuestCartPayload(
  raw: string,
  nowMs: number
): ParsedGuestCartPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "invalid" };
  }

  if (!isPlainObject(parsed) || !hasOnlyKeys(parsed, GUEST_CART_ROOT_KEYS)) {
    return { status: "invalid" };
  }

  if (
    !isArray(parsed.items) ||
    !parsed.items.every((item) => hasOnlyKeys(item, GUEST_CART_ITEM_KEYS))
  ) {
    return { status: "invalid" };
  }

  const validation = guestCartStorageSchema.safeParse(parsed);
  if (!validation.success) {
    return { status: "invalid" };
  }

  if (isGuestCartExpired(validation.data.updated_at, nowMs)) {
    return { status: "expired" };
  }

  return {
    status: "ok",
    items: toLightweightItems(validation.data.items),
    updatedAt: validation.data.updated_at,
  };
}

export function isGuestCartExpired(
  updatedAt: string,
  nowMs: number = Date.now()
): boolean {
  if (!isString(updatedAt) || isEmptyString(updatedAt)) {
    return true;
  }

  const parsedMs = Date.parse(updatedAt);
  if (!isNumber(parsedMs)) {
    return true;
  }

  return nowMs - parsedMs > GUEST_CART_TTL_MS;
}

export function clearGuestCart(
  storage: StorageLike | undefined = getDefaultStorage()
): void {
  if (isUndefined(storage)) {
    return;
  }

  try {
    storage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Ignore storage access errors (e.g. restricted browsing contexts).
  }
}

export function readGuestCart(
  storage: StorageLike | undefined = getDefaultStorage(),
  nowMs: number = Date.now()
): GuestCartReadResult {
  if (isUndefined(storage)) {
    return EMPTY_GUEST_CART_READ;
  }

  let raw: string | null;
  try {
    raw = storage.getItem(CART_STORAGE_KEY);
  } catch {
    return EMPTY_GUEST_CART_READ;
  }

  if (isNull(raw)) {
    return EMPTY_GUEST_CART_READ;
  }

  const result = parseGuestCartPayload(raw, nowMs);
  if (result.status === "invalid") {
    clearGuestCart(storage);
    return EMPTY_GUEST_CART_READ;
  }

  if (result.status === "expired") {
    clearGuestCart(storage);
    return {
      items: [],
      updatedAt: null,
      wasExpired: true,
    };
  }

  return {
    items: result.items,
    updatedAt: result.updatedAt,
    wasExpired: false,
  };
}

export function writeGuestCart(
  items: GuestCartItemRecord[],
  storage: StorageLike | undefined = getDefaultStorage(),
  nowMs: number = Date.now()
): GuestCartStorage {
  const sanitizedItems = toLightweightItems(items);
  const payload: GuestCartStorage = {
    items: sanitizedItems,
    updated_at: new Date(nowMs).toISOString(),
  };

  if (sanitizedItems.length === 0) {
    clearGuestCart(storage);
    return payload;
  }

  if (!isUndefined(storage)) {
    try {
      storage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or access errors.
    }
  }

  return payload;
}

export function upsertGuestCartItem(
  items: GuestCartItemRecord[],
  variantId: EntityId,
  quantity: number
): GuestCartUpsertResult {
  if (!isPositiveInteger(variantId) || !isPositiveInteger(quantity)) {
    return { ok: false, code: "VALIDATION_ERROR" };
  }

  const existingIndex = items.findIndex(
    (item) => item.variant_id === variantId
  );
  if (existingIndex !== -1) {
    const updatedItems = items.map((item, index) =>
      index === existingIndex ? { variant_id: variantId, quantity } : item
    );
    return { ok: true, items: updatedItems };
  }

  if (items.length >= MAX_DISTINCT_CART_ITEMS) {
    return { ok: false, code: "CART_DISTINCT_LIMIT_EXCEEDED" };
  }

  // Prepend new distinct items so the guest cart maintains newest-first order.
  return {
    ok: true,
    items: [{ variant_id: variantId, quantity }, ...items],
  };
}

export function removeGuestCartItem(
  items: GuestCartItemRecord[],
  variantId: EntityId
): GuestCartItemRecord[] {
  return items.filter((item) => item.variant_id !== variantId);
}

export function parseGuestCartStorageEvent(
  newValue: string | null,
  nowMs: number = Date.now()
): GuestCartReadResult {
  if (isNull(newValue)) {
    return EMPTY_GUEST_CART_READ;
  }

  const result = parseGuestCartPayload(newValue, nowMs);
  if (result.status === "expired") {
    return {
      items: [],
      updatedAt: null,
      wasExpired: true,
    };
  }

  if (result.status === "invalid") {
    return EMPTY_GUEST_CART_READ;
  }

  return {
    items: result.items,
    updatedAt: result.updatedAt,
    wasExpired: false,
  };
}

export function toCartItemInputs(
  items: GuestCartItemRecord[]
): CartItemInput[] {
  return items.map((item) => ({
    variantId: item.variant_id,
    quantity: item.quantity,
  }));
}

export function getGuestTotalQuantity(items: GuestCartItemRecord[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export const useGuestCartStore = createStore<GuestCartState>()((set, get) => ({
  items: [],
  updatedAt: null,
  isHydrated: false,
  wasExpired: false,
  previewTotalQuantity: null,
  isGuestMode: true,

  hydrateFromStorage: () => {
    if (!get().isGuestMode) {
      return;
    }

    const storage = getDefaultStorage();
    if (isUndefined(storage)) {
      return;
    }

    const result = readGuestCart(storage);
    set({
      items: result.items,
      updatedAt: result.updatedAt,
      wasExpired: result.wasExpired,
      isHydrated: true,
      previewTotalQuantity: null,
    });
  },

  setItemQuantity: (variantId, quantity) => {
    if (!get().isGuestMode) {
      return { ok: true };
    }

    const result = upsertGuestCartItem(get().items, variantId, quantity);
    if (!result.ok) {
      return result;
    }

    const persisted = writeGuestCart(result.items);
    set({
      items: persisted.items,
      updatedAt: persisted.items.length > 0 ? persisted.updated_at : null,
      previewTotalQuantity: null,
      wasExpired: false,
    });

    return { ok: true };
  },

  removeItem: (variantId) => {
    if (!get().isGuestMode) {
      return;
    }

    const nextItems = removeGuestCartItem(get().items, variantId);
    const persisted = writeGuestCart(nextItems);
    set({
      items: persisted.items,
      updatedAt: persisted.items.length > 0 ? persisted.updated_at : null,
      previewTotalQuantity: null,
    });
  },

  clear: () => {
    clearGuestCart();
    set({
      items: [],
      updatedAt: null,
      previewTotalQuantity: null,
      wasExpired: false,
    });
  },

  dismissExpired: () => {
    set({ wasExpired: false });
  },

  setPreviewTotalQuantity: (count) => {
    set({ previewTotalQuantity: count });
  },

  setGuestMode: (isGuest) => {
    // Do not auto-clear localStorage on sign-in so CartAuthSync can merge first.
    set({ isGuestMode: isGuest });
  },

  handleStorageEvent: (event) => {
    if (!get().isGuestMode) {
      return;
    }

    if (event.key !== CART_STORAGE_KEY && !isNull(event.key)) {
      return;
    }

    const result = parseGuestCartStorageEvent(event.newValue);
    set({
      items: result.items,
      updatedAt: result.updatedAt,
      wasExpired: result.wasExpired,
      previewTotalQuantity: null,
    });
  },
}));

export const useGuestCartSelector = createSelectorHooks(useGuestCartStore);

export function subscribeGuestCartCrossTab(): () => void {
  if (isUndefined(globalThis.window)) {
    return () => {};
  }

  const listener = (event: StorageEvent) => {
    useGuestCartStore.getState().handleStorageEvent(event);
  };

  globalThis.window.addEventListener("storage", listener);
  return () => {
    globalThis.window.removeEventListener("storage", listener);
  };
}
