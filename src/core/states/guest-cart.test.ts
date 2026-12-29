import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CART_STORAGE_KEY,
  GUEST_CART_TTL_MS,
  MAX_DISTINCT_CART_ITEMS,
} from "@/core/contracts/cart/constants";
import { type GuestCartItemRecord } from "@/core/contracts/cart/types";
import {
  clearGuestCart,
  getGuestTotalQuantity,
  isGuestCartExpired,
  parseGuestCartStorageEvent,
  readGuestCart,
  removeGuestCartItem,
  type StorageLike,
  subscribeGuestCartCrossTab,
  toCartItemInputs,
  upsertGuestCartItem,
  useGuestCartStore,
  writeGuestCart,
} from "@/core/states/cart";

function createMemoryStorage(initial?: Record<string, string>): StorageLike & {
  store: Map<string, string>;
  setItemSpy: ReturnType<typeof vi.fn>;
  removeItemSpy: ReturnType<typeof vi.fn>;
} {
  const store = new Map<string, string>(
    initial ? Object.entries(initial) : undefined
  );
  const setItemSpy = vi.fn((key: string, value: string) => {
    store.set(key, value);
  });
  const removeItemSpy = vi.fn((key: string) => {
    store.delete(key);
  });

  return {
    store,
    setItemSpy,
    removeItemSpy,
    getItem: (key) => store.get(key) ?? null,
    setItem: setItemSpy,
    removeItem: removeItemSpy,
  };
}

const FIXED_NOW_MS = Date.parse("2026-12-27T12:00:00.000Z");

describe("guest cart pure helpers", () => {
  it("expires carts older than 30 days and clears storage (T-FE-02)", () => {
    const thirtyOneDaysAgo = new Date(
      FIXED_NOW_MS - GUEST_CART_TTL_MS - 24 * 60 * 60 * 1000
    ).toISOString();

    expect(isGuestCartExpired(thirtyOneDaysAgo, FIXED_NOW_MS)).toBe(true);
    expect(isGuestCartExpired("not-a-date", FIXED_NOW_MS)).toBe(true);
    expect(isGuestCartExpired("", FIXED_NOW_MS)).toBe(true);

    const storage = createMemoryStorage({
      [CART_STORAGE_KEY]: JSON.stringify({
        items: [{ variant_id: 101, quantity: 2 }],
        updated_at: thirtyOneDaysAgo,
      }),
    });

    const result = readGuestCart(storage, FIXED_NOW_MS);

    expect(result).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: true,
    });
    expect(storage.getItem(CART_STORAGE_KEY)).toBeNull();
    expect(storage.removeItemSpy).toHaveBeenCalledWith(CART_STORAGE_KEY);
  });

  it("keeps carts strictly within the 30-day TTL window", () => {
    const exactBoundary = new Date(FIXED_NOW_MS - GUEST_CART_TTL_MS).toISOString();
    expect(isGuestCartExpired(exactBoundary, FIXED_NOW_MS)).toBe(false);

    const storage = createMemoryStorage({
      [CART_STORAGE_KEY]: JSON.stringify({
        items: [{ variant_id: 101, quantity: 1 }],
        updated_at: exactBoundary,
      }),
    });

    expect(readGuestCart(storage, FIXED_NOW_MS)).toEqual({
      items: [{ variant_id: 101, quantity: 1 }],
      updatedAt: exactBoundary,
      wasExpired: false,
    });
  });

  it("persists strictly lightweight fields with zero rich product data", () => {
    const storage = createMemoryStorage();
    const dirtyItem = {
      variant_id: 42,
      quantity: 3,
      title: "Should not persist",
      image: "https://example.com/a.png",
      basePrice: 100000,
      discountedPrice: 90000,
      attributes: { color: "red" },
      color: { id: 1, name: "red", hexCode: "#ff0000" },
    } as unknown as GuestCartItemRecord;

    const payload = writeGuestCart([dirtyItem], storage, FIXED_NOW_MS);
    const raw = storage.getItem(CART_STORAGE_KEY);
    expect(raw).not.toBeNull();

    const parsed = JSON.parse(raw as string) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual(["items", "updated_at"]);
    expect(parsed.updated_at).toBe(new Date(FIXED_NOW_MS).toISOString());

    const storedItems = parsed.items as Record<string, unknown>[];
    expect(storedItems).toHaveLength(1);
    expect(Object.keys(storedItems[0]).sort()).toEqual([
      "quantity",
      "variant_id",
    ]);
    expect(storedItems[0]).toEqual({ variant_id: 42, quantity: 3 });
    expect(payload).toEqual({
      items: [{ variant_id: 42, quantity: 3 }],
      updated_at: new Date(FIXED_NOW_MS).toISOString(),
    });
  });

  it("resets and clears legacy Zustand persist payloads and corrupted JSON", () => {
    const legacyStorage = createMemoryStorage({
      [CART_STORAGE_KEY]: JSON.stringify({
        state: {
          items: [{ name: "foo", basePrice: 100, quantity: 1 }],
          isHydrated: true,
        },
        version: 0,
      }),
    });

    expect(readGuestCart(legacyStorage, FIXED_NOW_MS)).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: false,
    });
    expect(legacyStorage.getItem(CART_STORAGE_KEY)).toBeNull();

    const corruptedStorage = createMemoryStorage({
      [CART_STORAGE_KEY]: "{invalid json",
    });

    expect(readGuestCart(corruptedStorage, FIXED_NOW_MS)).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: false,
    });
    expect(corruptedStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("rejects and clears payloads with unexpected root or item keys", () => {
    const validTimestamp = new Date(FIXED_NOW_MS).toISOString();

    const enrichedItemStorage = createMemoryStorage({
      [CART_STORAGE_KEY]: JSON.stringify({
        items: [
          {
            variant_id: 1,
            quantity: 1,
            title: "legacy",
            basePrice: 100,
          },
        ],
        updated_at: validTimestamp,
      }),
    });

    expect(readGuestCart(enrichedItemStorage, FIXED_NOW_MS)).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: false,
    });
    expect(enrichedItemStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    expect(enrichedItemStorage.removeItemSpy).toHaveBeenCalledWith(
      CART_STORAGE_KEY
    );

    const extraRootKeyStorage = createMemoryStorage({
      [CART_STORAGE_KEY]: JSON.stringify({
        items: [{ variant_id: 1, quantity: 1 }],
        updated_at: validTimestamp,
        extra: true,
      }),
    });

    expect(readGuestCart(extraRootKeyStorage, FIXED_NOW_MS)).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: false,
    });
    expect(extraRootKeyStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    expect(extraRootKeyStorage.removeItemSpy).toHaveBeenCalledWith(
      CART_STORAGE_KEY
    );
  });

  it("prepends new items newest-first and updates existing items in place", () => {
    let items: GuestCartItemRecord[] = [];

    const first = upsertGuestCartItem(items, 101, 1);
    expect(first.ok).toBe(true);
    items = first.ok ? first.items : items;

    const second = upsertGuestCartItem(items, 102, 2);
    expect(second.ok).toBe(true);
    items = second.ok ? second.items : items;

    const third = upsertGuestCartItem(items, 103, 1);
    expect(third.ok).toBe(true);
    items = third.ok ? third.items : items;

    expect(items.map((item) => item.variant_id)).toEqual([103, 102, 101]);

    const updated = upsertGuestCartItem(items, 101, 4);
    expect(updated.ok).toBe(true);
    items = updated.ok ? updated.items : items;

    expect(items).toEqual([
      { variant_id: 103, quantity: 1 },
      { variant_id: 102, quantity: 2 },
      { variant_id: 101, quantity: 4 },
    ]);
  });

  it("enforces the 30 distinct items cap while allowing updates to existing items", () => {
    const fullItems: GuestCartItemRecord[] = Array.from(
      { length: MAX_DISTINCT_CART_ITEMS },
      (_, index) => ({
        variant_id: index + 1,
        quantity: 1,
      })
    );

    const overflow = upsertGuestCartItem(
      fullItems,
      MAX_DISTINCT_CART_ITEMS + 1,
      1
    );
    expect(overflow).toEqual({
      ok: false,
      code: "CART_DISTINCT_LIMIT_EXCEEDED",
    });

    const updateExisting = upsertGuestCartItem(
      fullItems,
      MAX_DISTINCT_CART_ITEMS,
      5
    );
    expect(updateExisting.ok).toBe(true);
    if (updateExisting.ok) {
      expect(updateExisting.items).toHaveLength(MAX_DISTINCT_CART_ITEMS);
      expect(updateExisting.items[MAX_DISTINCT_CART_ITEMS - 1]).toEqual({
        variant_id: MAX_DISTINCT_CART_ITEMS,
        quantity: 5,
      });
    }
  });

  it("rejects invalid variant IDs and quantities below 1", () => {
    expect(upsertGuestCartItem([], 101, 0)).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
    });
    expect(upsertGuestCartItem([], 101, -2)).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
    });
    expect(upsertGuestCartItem([], 101, 1.5)).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
    });
    expect(upsertGuestCartItem([], 0, 1)).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
    });
  });

  it("removes storage key when writing an empty cart or clearing", () => {
    const storage = createMemoryStorage();
    writeGuestCart([{ variant_id: 7, quantity: 2 }], storage, FIXED_NOW_MS);
    expect(storage.getItem(CART_STORAGE_KEY)).not.toBeNull();

    const afterRemove = removeGuestCartItem(
      [{ variant_id: 7, quantity: 2 }],
      7
    );
    expect(afterRemove).toEqual([]);

    writeGuestCart(afterRemove, storage, FIXED_NOW_MS);
    expect(storage.getItem(CART_STORAGE_KEY)).toBeNull();

    writeGuestCart([{ variant_id: 9, quantity: 1 }], storage, FIXED_NOW_MS);
    clearGuestCart(storage);
    expect(storage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("parses cross-tab storage events safely", () => {
    const freshTimestamp = new Date(FIXED_NOW_MS).toISOString();
    const expiredTimestamp = new Date(
      FIXED_NOW_MS - GUEST_CART_TTL_MS - 1000
    ).toISOString();

    expect(parseGuestCartStorageEvent(null, FIXED_NOW_MS)).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: false,
    });

    expect(
      parseGuestCartStorageEvent(
        JSON.stringify({
          items: [{ variant_id: 55, quantity: 2 }],
          updated_at: freshTimestamp,
        }),
        FIXED_NOW_MS
      )
    ).toEqual({
      items: [{ variant_id: 55, quantity: 2 }],
      updatedAt: freshTimestamp,
      wasExpired: false,
    });

    expect(
      parseGuestCartStorageEvent(
        JSON.stringify({
          items: [{ variant_id: 55, quantity: 2 }],
          updated_at: expiredTimestamp,
        }),
        FIXED_NOW_MS
      )
    ).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: true,
    });

    expect(parseGuestCartStorageEvent("{bad", FIXED_NOW_MS)).toEqual({
      items: [],
      updatedAt: null,
      wasExpired: false,
    });
  });

  it("converts guest records to API inputs and computes total quantity", () => {
    const items: GuestCartItemRecord[] = [
      { variant_id: 10, quantity: 2 },
      { variant_id: 20, quantity: 5 },
    ];

    expect(toCartItemInputs(items)).toEqual([
      { variantId: 10, quantity: 2 },
      { variantId: 20, quantity: 5 },
    ]);
    expect(getGuestTotalQuantity(items)).toBe(7);
  });
});

describe("useGuestCartStore", () => {
  let mockStorage: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    mockStorage = createMemoryStorage();
    vi.stubGlobal("window", {
      localStorage: mockStorage,
    });
    useGuestCartStore.setState({
      items: [],
      updatedAt: null,
      isHydrated: false,
      wasExpired: false,
      previewTotalQuantity: null,
      isGuestMode: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not write or mirror to localStorage when signed in (isGuestMode=false)", () => {
    mockStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        items: [{ variant_id: 11, quantity: 1 }],
        updated_at: new Date(FIXED_NOW_MS).toISOString(),
      })
    );
    mockStorage.setItemSpy.mockClear();
    mockStorage.removeItemSpy.mockClear();

    useGuestCartStore.getState().setGuestMode(false);
    // Switching to signed-in mode must preserve storage for CartAuthSync merge.
    expect(mockStorage.removeItemSpy).not.toHaveBeenCalled();

    useGuestCartStore.getState().hydrateFromStorage();
    expect(useGuestCartStore.getState().isHydrated).toBe(false);

    const result = useGuestCartStore.getState().setItemQuantity(99, 2);
    expect(result).toEqual({ ok: true });
    expect(useGuestCartStore.getState().items).toEqual([]);
    expect(mockStorage.setItemSpy).not.toHaveBeenCalled();

    useGuestCartStore.getState().removeItem(99);
    expect(mockStorage.setItemSpy).not.toHaveBeenCalled();
    expect(mockStorage.removeItemSpy).not.toHaveBeenCalled();
  });

  it("hydrates, updates, removes, resets previewTotalQuantity, and clears", () => {
    useGuestCartStore.getState().hydrateFromStorage();
    expect(useGuestCartStore.getState().isHydrated).toBe(true);

    expect(useGuestCartStore.getState().setItemQuantity(101, 2)).toEqual({
      ok: true,
    });
    useGuestCartStore.getState().setPreviewTotalQuantity(5);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBe(5);

    expect(useGuestCartStore.getState().setItemQuantity(102, 1)).toEqual({
      ok: true,
    });
    expect(useGuestCartStore.getState().previewTotalQuantity).toBeNull();
    expect(
      useGuestCartStore.getState().items.map((item) => item.variant_id)
    ).toEqual([102, 101]);

    useGuestCartStore.getState().removeItem(102);
    expect(useGuestCartStore.getState().items).toEqual([
      { variant_id: 101, quantity: 2 },
    ]);

    useGuestCartStore.getState().clear();
    expect(useGuestCartStore.getState().items).toEqual([]);
    expect(useGuestCartStore.getState().updatedAt).toBeNull();
    expect(mockStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("sets wasExpired and clears storage when hydrating an expired cart, then dismissExpired resets it", () => {
    const expiredTimestamp = new Date(
      Date.now() - GUEST_CART_TTL_MS - 60_000
    ).toISOString();
    mockStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        items: [{ variant_id: 101, quantity: 2 }],
        updated_at: expiredTimestamp,
      })
    );
    useGuestCartStore.getState().setPreviewTotalQuantity(2);

    useGuestCartStore.getState().hydrateFromStorage();

    expect(useGuestCartStore.getState().isHydrated).toBe(true);
    expect(useGuestCartStore.getState().wasExpired).toBe(true);
    expect(useGuestCartStore.getState().items).toEqual([]);
    expect(useGuestCartStore.getState().updatedAt).toBeNull();
    expect(useGuestCartStore.getState().previewTotalQuantity).toBeNull();
    expect(mockStorage.getItem(CART_STORAGE_KEY)).toBeNull();

    useGuestCartStore.getState().dismissExpired();
    expect(useGuestCartStore.getState().wasExpired).toBe(false);
  });

  it("returns VALIDATION_ERROR and CART_DISTINCT_LIMIT_EXCEEDED without mutating state or storage", () => {
    const existingItems: GuestCartItemRecord[] = [{ variant_id: 10, quantity: 2 }];
    const existingUpdatedAt = new Date(FIXED_NOW_MS).toISOString();
    useGuestCartStore.setState({
      items: existingItems,
      updatedAt: existingUpdatedAt,
      previewTotalQuantity: 2,
    });

    const invalidResult = useGuestCartStore.getState().setItemQuantity(10, 0);
    expect(invalidResult).toEqual({ ok: false, code: "VALIDATION_ERROR" });
    expect(useGuestCartStore.getState().items).toEqual(existingItems);
    expect(useGuestCartStore.getState().updatedAt).toBe(existingUpdatedAt);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBe(2);
    expect(mockStorage.setItemSpy).not.toHaveBeenCalled();

    const fullItems: GuestCartItemRecord[] = Array.from(
      { length: MAX_DISTINCT_CART_ITEMS },
      (_, index) => ({
        variant_id: index + 1,
        quantity: 1,
      })
    );
    useGuestCartStore.setState({
      items: fullItems,
      updatedAt: existingUpdatedAt,
      previewTotalQuantity: MAX_DISTINCT_CART_ITEMS,
    });

    const overflowResult = useGuestCartStore
      .getState()
      .setItemQuantity(MAX_DISTINCT_CART_ITEMS + 1, 1);
    expect(overflowResult).toEqual({
      ok: false,
      code: "CART_DISTINCT_LIMIT_EXCEEDED",
    });
    expect(useGuestCartStore.getState().items).toEqual(fullItems);
    expect(useGuestCartStore.getState().updatedAt).toBe(existingUpdatedAt);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBe(
      MAX_DISTINCT_CART_ITEMS
    );
    expect(mockStorage.setItemSpy).not.toHaveBeenCalled();
  });

  it("handles cross-tab storage events and ignores unrelated keys or signed-in mode", () => {
    const freshTimestamp = new Date().toISOString();
    const expiredTimestamp = new Date(
      Date.now() - GUEST_CART_TTL_MS - 60_000
    ).toISOString();

    useGuestCartStore.getState().setPreviewTotalQuantity(9);
    useGuestCartStore.getState().handleStorageEvent({
      key: CART_STORAGE_KEY,
      newValue: JSON.stringify({
        items: [{ variant_id: 201, quantity: 3 }],
        updated_at: freshTimestamp,
      }),
    } as StorageEvent);

    expect(useGuestCartStore.getState().items).toEqual([
      { variant_id: 201, quantity: 3 },
    ]);
    expect(useGuestCartStore.getState().updatedAt).toBe(freshTimestamp);
    expect(useGuestCartStore.getState().wasExpired).toBe(false);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBeNull();

    useGuestCartStore.getState().setPreviewTotalQuantity(3);
    useGuestCartStore.getState().handleStorageEvent({
      key: "unrelated-storage-key",
      newValue: null,
    } as StorageEvent);

    expect(useGuestCartStore.getState().items).toEqual([
      { variant_id: 201, quantity: 3 },
    ]);
    expect(useGuestCartStore.getState().updatedAt).toBe(freshTimestamp);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBe(3);

    useGuestCartStore.getState().handleStorageEvent({
      key: CART_STORAGE_KEY,
      newValue: JSON.stringify({
        items: [{ variant_id: 201, quantity: 3 }],
        updated_at: expiredTimestamp,
      }),
    } as StorageEvent);

    expect(useGuestCartStore.getState().items).toEqual([]);
    expect(useGuestCartStore.getState().updatedAt).toBeNull();
    expect(useGuestCartStore.getState().wasExpired).toBe(true);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBeNull();

    useGuestCartStore.setState({
      items: [{ variant_id: 301, quantity: 1 }],
      updatedAt: freshTimestamp,
      wasExpired: false,
      previewTotalQuantity: 1,
    });
    useGuestCartStore.getState().handleStorageEvent({
      key: null,
      newValue: null,
    } as StorageEvent);

    expect(useGuestCartStore.getState().items).toEqual([]);
    expect(useGuestCartStore.getState().updatedAt).toBeNull();
    expect(useGuestCartStore.getState().wasExpired).toBe(false);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBeNull();

    useGuestCartStore.setState({
      items: [{ variant_id: 401, quantity: 2 }],
      updatedAt: freshTimestamp,
      wasExpired: false,
      previewTotalQuantity: 2,
      isGuestMode: false,
    });
    useGuestCartStore.getState().handleStorageEvent({
      key: CART_STORAGE_KEY,
      newValue: null,
    } as StorageEvent);

    expect(useGuestCartStore.getState().items).toEqual([
      { variant_id: 401, quantity: 2 },
    ]);
    expect(useGuestCartStore.getState().updatedAt).toBe(freshTimestamp);
    expect(useGuestCartStore.getState().previewTotalQuantity).toBe(2);
  });

  it("subscribes to window storage events, forwards them to the store, and unsubscribes cleanly", () => {
    const listeners = new Map<string, Set<(event: StorageEvent) => void>>();
    const addEventListenerSpy = vi.fn(
      (type: string, listener: (event: StorageEvent) => void) => {
        const group = listeners.get(type) ?? new Set();
        group.add(listener);
        listeners.set(type, group);
      }
    );
    const removeEventListenerSpy = vi.fn(
      (type: string, listener: (event: StorageEvent) => void) => {
        listeners.get(type)?.delete(listener);
      }
    );

    vi.stubGlobal("window", {
      localStorage: mockStorage,
      addEventListener: addEventListenerSpy,
      removeEventListener: removeEventListenerSpy,
    });

    const unsubscribe = subscribeGuestCartCrossTab();
    expect(addEventListenerSpy).toHaveBeenCalledTimes(1);
    expect(addEventListenerSpy).toHaveBeenCalledWith(
      "storage",
      expect.any(Function)
    );

    const freshTimestamp = new Date().toISOString();
    const storageEvent = {
      key: CART_STORAGE_KEY,
      newValue: JSON.stringify({
        items: [{ variant_id: 505, quantity: 4 }],
        updated_at: freshTimestamp,
      }),
    } as StorageEvent;

    for (const listener of listeners.get("storage") ?? []) {
      listener(storageEvent);
    }

    expect(useGuestCartStore.getState().items).toEqual([
      { variant_id: 505, quantity: 4 },
    ]);
    expect(useGuestCartStore.getState().updatedAt).toBe(freshTimestamp);

    unsubscribe();
    expect(removeEventListenerSpy).toHaveBeenCalledTimes(1);
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "storage",
      addEventListenerSpy.mock.calls[0][1]
    );
    expect(listeners.get("storage")?.size ?? 0).toBe(0);

    for (const listener of listeners.get("storage") ?? []) {
      listener({
        key: CART_STORAGE_KEY,
        newValue: null,
      } as StorageEvent);
    }
    expect(useGuestCartStore.getState().items).toEqual([
      { variant_id: 505, quantity: 4 },
    ]);
  });
});
