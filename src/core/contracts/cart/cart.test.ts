import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";

import {
  buildCartSnapshot,
  type MockCartCatalogVariant,
} from "@/core/mocks/configs/cart-handlers";
import { normalizeApiError } from "@/core/services/configs/error/normalizeError";
import { unwrapCartEnvelope } from "@/core/services/domains/cart/cart-api";
import { ERROR_MESSAGES } from "@/core/services/error-messages";
import { transformKeys } from "@/core/utils/helpers";

import {
  CART_QUANTITY_DEBOUNCE_MS,
  CART_STORAGE_KEY,
  CART_UX_COPY,
  GUEST_CART_TTL_MS,
  MAX_DISTINCT_CART_ITEMS,
} from "./constants";
import {
  cartItemInputSchema,
  cartPreviewRequestSchema,
  cartSetQuantitySchema,
  guestCartStorageSchema,
} from "./schema";
import { EMPTY_CART_SNAPSHOT, type CartSnapshotResponse } from "./types";

function makeAxiosError(status: number, data: unknown) {
  const headers = new AxiosHeaders();
  return new AxiosError(
    "Request failed",
    "ERR_BAD_RESPONSE",
    undefined,
    undefined,
    {
      status,
      statusText: "Error",
      headers,
      config: { headers },
      data,
    },
  );
}

describe("cart contracts and constants", () => {
  it("exports expected constants and exact Persian UX copy", () => {
    expect(CART_STORAGE_KEY).toBe("fine-shop-cart");
    expect(MAX_DISTINCT_CART_ITEMS).toBe(30);
    expect(GUEST_CART_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
    expect(CART_QUANTITY_DEBOUNCE_MS).toBe(300);

    expect(CART_UX_COPY).toEqual({
      LOADING: "در حال به‌روزرسانی اطلاعات زندهٔ سبد خرید...",
      EMPTY: "سبد خرید شما خالی است.",
      EMPTY_CTA: "بازگشت به فروشگاه",
      CART_ITEM_ADDED: "کالا به سبد خرید اضافه شد.",
      CART_ITEM_ADDED_LINK: "مشاهده سبد خرید",
      CART_DISTINCT_LIMIT_EXCEEDED:
        "حداکثر ۳۰ کالای متفاوت می‌تواند هم‌زمان در سبد خرید باشد.",
      CART_ITEM_STOCK_CLAMPED:
        "موجودی این کالا کاهش یافته و تعداد آن به حداکثر موجودی فعلی تنظیم شد.",
      CART_ITEM_UNAVAILABLE:
        "ناموجود — برای ادامهٔ خرید، این کالا را از سبد حذف کنید.",
      UNAVAILABLE_BADGE: "ناموجود",
      UNAVAILABLE_EXCLUDED: "محاسبه نشده در جمع سبد",
      CART_MERGE_SUCCESS: "سبد خرید قبلی شما با کالاهای جدید ادغام شد.",
      CART_MERGE_ITEM_SKIPPED:
        "برخی از کالاهای سبد موقت ناموجود یا غیرفعال بودند و به سبد حساب شما اضافه نشدند.",
      CART_MERGE_LIMIT_REACHED:
        "به دلیل تکمیل ظرفیت ۳۰ کالا، برخی از اقلام جدید به سبد اضافه نشدند.",
      NETWORK_ERROR:
        "ارتباط برقرار نشد و تعداد کالا به آخرین مقدار تأییدشده بازگردانده شد.",
      CHECKOUT_BLOCKED_UNAVAILABLE:
        "تا زمان حذف کالاهای ناموجود، امکان ادامه به پرداخت وجود ندارد.",
      GUEST_EXPIRED: "مدت نگهداری سبد خرید موقت به پایان رسید و سبد خالی شد.",
    });
  });

  it("validates cart item inputs and rejects quantities below 1", () => {
    expect(
      cartItemInputSchema.safeParse({ variantId: 101, quantity: 2 }).success,
    ).toBe(true);
    expect(
      cartItemInputSchema.safeParse({ variantId: 101, quantity: 0 }).success,
    ).toBe(false);
    expect(
      cartItemInputSchema.safeParse({ variantId: 101, quantity: -1 }).success,
    ).toBe(false);
    expect(
      cartItemInputSchema.safeParse({ variantId: 0, quantity: 1 }).success,
    ).toBe(false);
    expect(cartSetQuantitySchema.safeParse({ quantity: 1 }).success).toBe(true);
    expect(cartSetQuantitySchema.safeParse({ quantity: 0 }).success).toBe(
      false,
    );
    expect(cartSetQuantitySchema.safeParse({ quantity: 1.5 }).success).toBe(
      false,
    );
  });

  it("enforces max 30 distinct items and rejects duplicate variant IDs in preview schema", () => {
    const thirtyUnique = Array.from({ length: 30 }, (_, index) => ({
      variantId: index + 1,
      quantity: 1,
    }));
    const thirtyOneUnique = [...thirtyUnique, { variantId: 31, quantity: 1 }];
    const withDuplicates = [
      { variantId: 101, quantity: 1 },
      { variantId: 101, quantity: 2 },
    ];

    expect(
      cartPreviewRequestSchema.safeParse({ items: thirtyUnique }).success,
    ).toBe(true);
    expect(
      cartPreviewRequestSchema.safeParse({ items: thirtyOneUnique }).success,
    ).toBe(false);
    expect(
      cartPreviewRequestSchema.safeParse({ items: withDuplicates }).success,
    ).toBe(false);
  });

  it("validates guestCartStorageSchema with snake_case keys, duplicates, and ISO timestamps", () => {
    expect(
      guestCartStorageSchema.safeParse({
        items: [{ variant_id: 101, quantity: 2 }],
        updated_at: "2026-12-27T17:00:00.000Z",
      }).success,
    ).toBe(true);

    expect(
      guestCartStorageSchema.safeParse({
        items: [{ variant_id: 101, quantity: 2 }],
        updated_at: "2026-12-27T20:30:00+03:30",
      }).success,
    ).toBe(true);

    expect(
      guestCartStorageSchema.safeParse({
        items: [
          { variant_id: 101, quantity: 1 },
          { variant_id: 101, quantity: 2 },
        ],
        updated_at: "2026-12-27T17:00:00.000Z",
      }).success,
    ).toBe(false);

    expect(
      guestCartStorageSchema.safeParse({
        items: [{ variant_id: 101, quantity: 1 }],
        updated_at: "not-a-date",
      }).success,
    ).toBe(false);
  });
});

describe("cart envelope and key transformation", () => {
  it("unwraps { data, meta: null } envelope", () => {
    const result = unwrapCartEnvelope<CartSnapshotResponse>({
      data: EMPTY_CART_SNAPSHOT,
      meta: null,
    });

    expect(result).toEqual(EMPTY_CART_SNAPSHOT);
  });

  it("preserves dynamic keys inside attributes while transforming outer keys", () => {
    const preserved = new Set(["attributes"]);
    const rawResponse = {
      data: {
        items: [
          {
            variant_id: 101,
            product_id: 10,
            attributes: {
              size_eu: "42",
              fabric_type: "linen",
            },
            base_price: 450_000,
            discounted_price: 400_000,
            line_total: 400_000,
            availability_status: "AVAILABLE",
            warning_code: null,
          },
        ],
      },
      meta: null,
    };

    const transformed = transformKeys(rawResponse, "camel", {
      preserveSubtreeKeys: preserved,
    });

    expect(transformed.data.items[0]).toMatchObject({
      variantId: 101,
      productId: 10,
      basePrice: 450_000,
      discountedPrice: 400_000,
      lineTotal: 400_000,
      availabilityStatus: "AVAILABLE",
      warningCode: null,
      attributes: {
        size_eu: "42",
        fabric_type: "linen",
      },
    });
  });
});

describe("normalizeApiError cart error codes and detail fallback", () => {
  it("recognizes all 6 new error codes in ERROR_MESSAGES and normalizeApiError", () => {
    const codes = [
      "AUTH_REQUIRED",
      "CART_DISTINCT_LIMIT_EXCEEDED",
      "CART_ITEM_STOCK_CLAMPED",
      "CART_ITEM_UNAVAILABLE",
      "CART_MERGE_ITEM_SKIPPED",
      "CART_MERGE_LIMIT_REACHED",
    ] as const;

    for (const code of codes) {
      expect(ERROR_MESSAGES[code]).toBeTruthy();
      const normalized = normalizeApiError(
        makeAxiosError(400, {
          error: {
            code,
            message: ERROR_MESSAGES[code],
            details: null,
          },
        }),
      );
      expect(normalized.code).toBe(code);
    }
  });

  it("falls back to envelope.detail and stringifies numeric values when details is absent", () => {
    const normalized = normalizeApiError(
      makeAxiosError(400, {
        error: {
          code: "CART_DISTINCT_LIMIT_EXCEEDED",
          message: "Max items exceeded",
          detail: { max_items: 30, retry: false },
        },
      }),
    );

    expect(normalized).toMatchObject({
      code: "CART_DISTINCT_LIMIT_EXCEEDED",
      status: 400,
      details: {
        max_items: ["30"],
        retry: ["false"],
      },
    });
  });

  it("prefers envelope.details over envelope.detail when both are present", () => {
    const normalized = normalizeApiError(
      makeAxiosError(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "Bad input",
          details: { quantity: ["Must be >= 1"] },
          detail: { fallback: 1 },
        },
      }),
    );

    expect(normalized.details).toEqual({
      quantity: ["Must be >= 1"],
    });
  });
});

describe("buildCartSnapshot pricing math", () => {
  it("computes T-BE-16 totals for discounted + regular + unavailable items", () => {
    const catalog = new Map<number, MockCartCatalogVariant>([
      [
        1,
        {
          variant_id: 1,
          product_id: 1,
          title: "Discounted Item",
          image: null,
          color: null,
          attributes: {},
          base_price: 200_000,
          discounted_price: 150_000,
          stock: 5,
        },
      ],
      [
        2,
        {
          variant_id: 2,
          product_id: 2,
          title: "Regular Item",
          image: null,
          color: null,
          attributes: {},
          base_price: 100_000,
          discounted_price: null,
          stock: 5,
        },
      ],
      [
        3,
        {
          variant_id: 3,
          product_id: 3,
          title: "Unavailable Item",
          image: null,
          color: null,
          attributes: {},
          base_price: 500_000,
          discounted_price: null,
          stock: 0,
        },
      ],
    ]);

    const snapshot = buildCartSnapshot(
      [
        { variant_id: 1, quantity: 2 },
        { variant_id: 2, quantity: 1 },
        { variant_id: 3, quantity: 1 },
      ],
      [],
      catalog,
    );

    expect(snapshot.summary).toEqual({
      distinct_items_count: 3,
      total_quantity: 3,
      subtotal_price: 500_000,
      total_discount: 100_000,
      payable_total: 400_000,
      has_unavailable_items: true,
      can_checkout: false,
    });
    expect(snapshot.items[2].line_total).toBe(0);
    expect(snapshot.items[2].availability_status).toBe("UNAVAILABLE");
    expect(snapshot.items[2].warning_code).toBe("CART_ITEM_UNAVAILABLE");
  });

  it("returns empty summary with can_checkout false for an empty cart", () => {
    const snapshot = buildCartSnapshot([]);

    expect(snapshot.items).toEqual([]);
    expect(snapshot.summary).toEqual({
      distinct_items_count: 0,
      total_quantity: 0,
      subtotal_price: 0,
      total_discount: 0,
      payable_total: 0,
      has_unavailable_items: false,
      can_checkout: false,
    });
  });

  it("clamps quantities above stock and attaches CART_ITEM_STOCK_CLAMPED warning", () => {
    const snapshot = buildCartSnapshot([{ variant_id: 201, quantity: 10 }]);

    expect(snapshot.items[0].quantity).toBe(3);
    expect(snapshot.items[0].warning_code).toBe("CART_ITEM_STOCK_CLAMPED");
    expect(snapshot.warnings).toEqual([
      {
        code: "CART_ITEM_STOCK_CLAMPED",
        variant_id: 201,
        requested_quantity: 10,
        stock: 3,
      },
    ]);
  });
});
