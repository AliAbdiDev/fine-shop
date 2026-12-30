import {
  isNull,
  isNullOrUndefined,
  isNumber,
  isPlainObject,
  isString,
} from "@sindresorhus/is";
import { http, HttpResponse, type RequestHandler } from "msw";

import { MAX_DISTINCT_CART_ITEMS } from "@/core/contracts/cart/constants";
import {
  type CartAvailabilityStatus,
  type CartItemWarningCode,
  type CartRootWarningCode,
} from "@/core/contracts/cart/types";

const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export type MockCartCatalogVariant = {
  variant_id: number;
  product_id: number;
  title: string;
  image: { id: number; url: string; alt: string } | null;
  color: { value: string; label: string; hex: string } | null;
  attributes: Record<string, string>;
  base_price: number;
  discounted_price: number | null;
  stock: number;
};

export type MockCartStoredItem = {
  variant_id: number;
  quantity: number;
};

export type MockCartWarning = {
  code: CartRootWarningCode;
  variant_id?: number;
  requested_quantity?: number;
  stock?: number;
  detail?: Record<string, unknown>;
};

export type MockCartItemSnapshot = {
  variant_id: number;
  product_id: number;
  title: string;
  image: { id: number; url: string; alt: string } | null;
  color: { value: string; label: string; hex: string } | null;
  attributes: Record<string, string>;
  quantity: number;
  base_price: number;
  discounted_price: number | null;
  line_total: number;
  stock: number;
  availability_status: CartAvailabilityStatus;
  warning_code: CartItemWarningCode | null;
};

export type MockCartSummary = {
  distinct_items_count: number;
  total_quantity: number;
  subtotal_price: number;
  total_discount: number;
  payable_total: number;
  has_unavailable_items: boolean;
  can_checkout: boolean;
};

export type MockCartSnapshot = {
  items: MockCartItemSnapshot[];
  summary: MockCartSummary;
  warnings: MockCartWarning[];
};

function createGeneratedCatalogEntries(): Array<
  [number, MockCartCatalogVariant]
> {
  const entries: Array<[number, MockCartCatalogVariant]> = [];
  for (let id = 1001; id <= 1035; id += 1) {
    entries.push([
      id,
      {
        variant_id: id,
        product_id: id,
        title: `کالای تستی ${id}`,
        image: {
          id: id * 10,
          url: "/images/landing/cats/cat-1.webp",
          alt: `کالای تستی ${id}`,
        },
        color: { value: "black", label: "مشکی", hex: "#000000" },
        attributes: { size: "M" },
        base_price: 100_000,
        discounted_price: null,
        stock: 10,
      },
    ]);
  }
  return entries;
}

export const MOCK_CART_CATALOG = new Map<number, MockCartCatalogVariant>([
  [
    101,
    {
      variant_id: 101,
      product_id: 10,
      title: "پیراهن کتان",
      image: {
        id: 1011,
        url: "/images/landing/lifestyle1.webp",
        alt: "پیراهن کتان مشکی",
      },
      color: { value: "black", label: "مشکی", hex: "#000000" },
      attributes: { size: "L" },
      base_price: 450_000,
      discounted_price: 400_000,
      stock: 5,
    },
  ],
  [
    102,
    {
      variant_id: 102,
      product_id: 10,
      title: "پیراهن کتان",
      image: {
        id: 1021,
        url: "/images/landing/lifestyle2.webp",
        alt: "پیراهن کتان سفید",
      },
      color: { value: "white", label: "سفید", hex: "#FFFFFF" },
      attributes: { size: "M" },
      base_price: 450_000,
      discounted_price: null,
      stock: 4,
    },
  ],
  [
    201,
    {
      variant_id: 201,
      product_id: 20,
      title: "هدفون بی‌سیم",
      image: {
        id: 2011,
        url: "/images/landing/lifestyle3.webp",
        alt: "هدفون بی‌سیم",
      },
      color: { value: "silver", label: "نقره‌ای", hex: "#C0C0C0" },
      attributes: { warranty: "18m" },
      base_price: 1_200_000,
      discounted_price: 1_000_000,
      stock: 3,
    },
  ],
  [
    301,
    {
      variant_id: 301,
      product_id: 30,
      title: "کفش ورزشی سفید",
      image: {
        id: 3011,
        url: "/images/landing/hero1.webp",
        alt: "کفش ورزشی سفید",
      },
      color: { value: "white", label: "سفید", hex: "#FFFFFF" },
      attributes: { size: "42" },
      base_price: 800_000,
      discounted_price: null,
      stock: 0,
    },
  ],
  ...createGeneratedCatalogEntries(),
]);

const cartsByToken = new Map<string, MockCartStoredItem[]>();

function getOrCreateUserCart(token: string): MockCartStoredItem[] {
  const existing = cartsByToken.get(token);
  if (existing) return existing;

  const created: MockCartStoredItem[] = [];
  cartsByToken.set(token, created);
  return created;
}

function readBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

function okEnvelope<T>(data: T) {
  return HttpResponse.json({ data, meta: null }, { status: 200 });
}

function cartError(
  status: number,
  code: string,
  message: string,
  detail: Record<string, unknown> | null = null,
) {
  return HttpResponse.json(
    {
      error: {
        code,
        message,
        details: detail,
        detail,
      },
    },
    { status },
  );
}

function isPositiveInteger(value: unknown): value is number {
  return isNumber(value) && Number.isInteger(value) && value >= 1;
}

function parseItemsBody(
  body: unknown,
):
  | { ok: true; items: MockCartStoredItem[] }
  | { ok: false; status: number; code: string; message: string; detail?: Record<string, unknown> } {
  if (!isPlainObject(body) || !Array.isArray(body.items)) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "The items field must be an array.",
    };
  }

  const seen = new Set<number>();
  const items: MockCartStoredItem[] = [];

  for (const entry of body.items) {
    if (!isPlainObject(entry)) {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Each cart item must be an object.",
      };
    }

    const variantId = entry.variant_id;
    const quantity = entry.quantity;

    if (!isPositiveInteger(variantId) || !isPositiveInteger(quantity)) {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Each item requires positive integer variant_id and quantity.",
      };
    }

    if (seen.has(variantId)) {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Duplicate variant_id values are not allowed.",
      };
    }

    seen.add(variantId);
    items.push({ variant_id: variantId, quantity });
  }

  if (items.length > MAX_DISTINCT_CART_ITEMS) {
    return {
      ok: false,
      status: 400,
      code: "CART_DISTINCT_LIMIT_EXCEEDED",
      message: "Maximum distinct cart items exceeded.",
      detail: { max_items: MAX_DISTINCT_CART_ITEMS },
    };
  }

  return { ok: true, items };
}

export function buildCartSnapshot(
  storedItems: MockCartStoredItem[],
  extraWarnings: MockCartWarning[] = [],
  catalog: ReadonlyMap<number, MockCartCatalogVariant> = MOCK_CART_CATALOG,
): MockCartSnapshot {
  const items: MockCartItemSnapshot[] = [];
  const warnings: MockCartWarning[] = [...extraWarnings];

  let totalQuantity = 0;
  let subtotalPrice = 0;
  let totalDiscount = 0;
  let payableTotal = 0;
  let hasUnavailableItems = false;

  for (const entry of storedItems) {
    const variant = catalog.get(entry.variant_id);

    if (!variant || variant.stock <= 0) {
      hasUnavailableItems = true;
      items.push({
        variant_id: entry.variant_id,
        product_id: variant?.product_id ?? entry.variant_id,
        title: variant?.title ?? "کالای ناموجود",
        image: variant?.image ?? null,
        color: variant?.color ?? null,
        attributes: variant ? { ...variant.attributes } : {},
        quantity: entry.quantity,
        base_price: variant?.base_price ?? 0,
        discounted_price: variant?.discounted_price ?? null,
        line_total: 0,
        stock: 0,
        availability_status: "UNAVAILABLE",
        warning_code: "CART_ITEM_UNAVAILABLE",
      });
      continue;
    }

    const isClamped = entry.quantity > variant.stock;
    const effectiveQty = isClamped ? variant.stock : entry.quantity;
    const effectivePrice = isNull(variant.discounted_price)
      ? variant.base_price
      : variant.discounted_price;
    const unitDiscount =
      !isNull(variant.discounted_price) &&
      variant.discounted_price < variant.base_price
        ? variant.base_price - variant.discounted_price
        : 0;
    const lineTotal = effectivePrice * effectiveQty;

    totalQuantity += effectiveQty;
    subtotalPrice += variant.base_price * effectiveQty;
    totalDiscount += unitDiscount * effectiveQty;
    payableTotal += lineTotal;

    const warningCode: CartItemWarningCode | null = isClamped
      ? "CART_ITEM_STOCK_CLAMPED"
      : null;

    if (isClamped) {
      const alreadyWarned = warnings.some(
        (warning) =>
          warning.code === "CART_ITEM_STOCK_CLAMPED" &&
          warning.variant_id === variant.variant_id,
      );
      if (!alreadyWarned) {
        warnings.push({
          code: "CART_ITEM_STOCK_CLAMPED",
          variant_id: variant.variant_id,
          requested_quantity: entry.quantity,
          stock: variant.stock,
        });
      }
    }

    items.push({
      variant_id: variant.variant_id,
      product_id: variant.product_id,
      title: variant.title,
      image: variant.image,
      color: variant.color,
      attributes: { ...variant.attributes },
      quantity: effectiveQty,
      base_price: variant.base_price,
      discounted_price: variant.discounted_price,
      line_total: lineTotal,
      stock: variant.stock,
      availability_status: "AVAILABLE",
      warning_code: warningCode,
    });
  }

  return {
    items,
    summary: {
      distinct_items_count: items.length,
      total_quantity: totalQuantity,
      subtotal_price: subtotalPrice,
      total_discount: totalDiscount,
      payable_total: payableTotal,
      has_unavailable_items: hasUnavailableItems,
      can_checkout: items.length > 0 && !hasUnavailableItems,
    },
    warnings,
  };
}

function parseVariantIdParam(param: string | readonly string[] | undefined) {
  if (!isString(param)) return null;
  const parsed = Number(param);
  return isPositiveInteger(parsed) ? parsed : null;
}

async function safeReadJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export const cartOverrides: RequestHandler[] = [
  http.post(`${BASE}/api/cart/preview/`, async ({ request }) => {
    const body = await safeReadJson(request);
    const parsed = parseItemsBody(body);

    if (!parsed.ok) {
      return cartError(
        parsed.status,
        parsed.code,
        parsed.message,
        parsed.detail ?? null,
      );
    }

    return okEnvelope(buildCartSnapshot(parsed.items));
  }),

  http.get(`${BASE}/api/cart/`, ({ request }) => {
    const token = readBearerToken(request);
    if (!token) {
      return cartError(401, "AUTH_REQUIRED", "Authentication is required.");
    }

    const cart = getOrCreateUserCart(token);
    return okEnvelope(buildCartSnapshot(cart));
  }),

  http.put(`${BASE}/api/cart/items/:variantId/`, async ({ params, request }) => {
    const token = readBearerToken(request);
    if (!token) {
      return cartError(401, "AUTH_REQUIRED", "Authentication is required.");
    }

    const variantId = parseVariantIdParam(params.variantId);
    if (isNullOrUndefined(variantId)) {
      return cartError(400, "VALIDATION_ERROR", "Invalid variant_id parameter.");
    }

    const body = await safeReadJson(request);
    if (!isPlainObject(body) || !isPositiveInteger(body.quantity)) {
      return cartError(
        400,
        "VALIDATION_ERROR",
        "Quantity must be an integer greater than or equal to 1.",
      );
    }

    const variant = MOCK_CART_CATALOG.get(variantId);
    if (!variant) {
      return cartError(404, "NOT_FOUND", "Variant not found.");
    }

    if (variant.stock <= 0) {
      return cartError(
        409,
        "CART_ITEM_UNAVAILABLE",
        "This variant is currently unavailable.",
      );
    }

    const cart = getOrCreateUserCart(token);
    const existing = cart.find((item) => item.variant_id === variantId);

    if (!existing && cart.length >= MAX_DISTINCT_CART_ITEMS) {
      return cartError(
        400,
        "CART_DISTINCT_LIMIT_EXCEEDED",
        "Maximum distinct cart items exceeded.",
        { max_items: MAX_DISTINCT_CART_ITEMS },
      );
    }

    const requestedQuantity = body.quantity;
    const clampedQuantity = Math.min(requestedQuantity, variant.stock);
    const extraWarnings: MockCartWarning[] = [];

    if (requestedQuantity > variant.stock) {
      extraWarnings.push({
        code: "CART_ITEM_STOCK_CLAMPED",
        variant_id: variantId,
        requested_quantity: requestedQuantity,
        stock: variant.stock,
      });
    }

    if (existing) {
      // Mutate in place to preserve newest-first ordering.
      existing.quantity = clampedQuantity;
    } else {
      cart.unshift({ variant_id: variantId, quantity: clampedQuantity });
    }

    const snapshot = buildCartSnapshot(cart, extraWarnings);
    if (requestedQuantity > variant.stock) {
      const target = snapshot.items.find(
        (item) => item.variant_id === variantId,
      );
      if (target) {
        target.warning_code = "CART_ITEM_STOCK_CLAMPED";
      }
    }

    return okEnvelope(snapshot);
  }),

  http.delete(`${BASE}/api/cart/items/:variantId/`, ({ params, request }) => {
    const token = readBearerToken(request);
    if (!token) {
      return cartError(401, "AUTH_REQUIRED", "Authentication is required.");
    }

    const variantId = parseVariantIdParam(params.variantId);
    if (isNullOrUndefined(variantId)) {
      return cartError(400, "VALIDATION_ERROR", "Invalid variant_id parameter.");
    }

    const cart = getOrCreateUserCart(token);
    const nextCart = cart.filter((item) => item.variant_id !== variantId);
    if (nextCart.length === cart.length) {
      return cartError(404, "NOT_FOUND", "Item not found in cart.");
    }
    cartsByToken.set(token, nextCart);

    return okEnvelope(buildCartSnapshot(nextCart));
  }),

  http.post(`${BASE}/api/cart/merge/`, async ({ request }) => {
    const token = readBearerToken(request);
    if (!token) {
      return cartError(401, "AUTH_REQUIRED", "Authentication is required.");
    }

    const body = await safeReadJson(request);
    const parsed = parseItemsBody(body);
    if (!parsed.ok) {
      return cartError(
        parsed.status,
        parsed.code,
        parsed.message,
        parsed.detail ?? null,
      );
    }

    const cart = getOrCreateUserCart(token);
    const warnings: MockCartWarning[] = [];

    let addedCount = 0;
    let updatedCount = 0;
    let skippedUnavailableCount = 0;
    let skippedLimitCount = 0;
    let hasSkippedWarning = false;
    let hasLimitWarning = false;

    for (const guestItem of parsed.items) {
      const variant = MOCK_CART_CATALOG.get(guestItem.variant_id);

      if (!variant || variant.stock <= 0) {
        skippedUnavailableCount += 1;
        if (!hasSkippedWarning) {
          hasSkippedWarning = true;
          warnings.push({ code: "CART_MERGE_ITEM_SKIPPED" });
        }
        continue;
      }

      const existing = cart.find(
        (item) => item.variant_id === guestItem.variant_id,
      );

      if (existing) {
        const combinedQty = existing.quantity + guestItem.quantity;
        existing.quantity = Math.min(combinedQty, variant.stock);
        updatedCount += 1;
        if (combinedQty > variant.stock) {
          warnings.push({
            code: "CART_ITEM_STOCK_CLAMPED",
            variant_id: variant.variant_id,
            requested_quantity: combinedQty,
            stock: variant.stock,
          });
        }
        continue;
      }

      if (cart.length >= MAX_DISTINCT_CART_ITEMS) {
        skippedLimitCount += 1;
        if (!hasLimitWarning) {
          hasLimitWarning = true;
          warnings.push({ code: "CART_MERGE_LIMIT_REACHED" });
        }
        continue;
      }

      const initialQty = Math.min(guestItem.quantity, variant.stock);
      cart.unshift({ variant_id: guestItem.variant_id, quantity: initialQty });
      addedCount += 1;

      if (guestItem.quantity > variant.stock) {
        warnings.push({
          code: "CART_ITEM_STOCK_CLAMPED",
          variant_id: variant.variant_id,
          requested_quantity: guestItem.quantity,
          stock: variant.stock,
        });
      }
    }

    const snapshot = buildCartSnapshot(cart, warnings);
    for (const warning of warnings) {
      if (
        warning.code === "CART_ITEM_STOCK_CLAMPED" &&
        isNumber(warning.variant_id)
      ) {
        const target = snapshot.items.find(
          (item) => item.variant_id === warning.variant_id,
        );
        if (target) target.warning_code = "CART_ITEM_STOCK_CLAMPED";
      }
    }

    return okEnvelope({
      cart: snapshot,
      merge_summary: {
        added_count: addedCount,
        updated_count: updatedCount,
        skipped_unavailable_count: skippedUnavailableCount,
        skipped_limit_count: skippedLimitCount,
      },
    });
  }),
];
