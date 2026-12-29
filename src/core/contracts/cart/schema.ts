import { z } from "zod";

import { MAX_DISTINCT_CART_ITEMS } from "./constants";

function hasUniqueIds<T>(items: T[], getId: (item: T) => number): boolean {
  const seen = new Set<number>();
  for (const item of items) {
    const id = getId(item);
    if (seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

export const cartItemInputSchema = z.object({
  variantId: z.number().int().positive(),
  quantity: z.number().int().min(1),
});

export const cartPreviewRequestSchema = z.object({
  items: z
    .array(cartItemInputSchema)
    .max(MAX_DISTINCT_CART_ITEMS)
    .refine((items) => hasUniqueIds(items, (item) => item.variantId), {
      message: "Duplicate variantId entries are not allowed.",
    }),
});

export const cartSetQuantitySchema = z.object({
  quantity: z.number().int().min(1),
});

export const guestCartItemSchema = z.object({
  variant_id: z.number().int().positive(),
  quantity: z.number().int().min(1),
});

export const guestCartStorageSchema = z.object({
  items: z
    .array(guestCartItemSchema)
    .max(MAX_DISTINCT_CART_ITEMS)
    .refine((items) => hasUniqueIds(items, (item) => item.variant_id), {
      message: "Duplicate variant_id entries are not allowed.",
    }),
  updated_at: z.iso.datetime({ offset: true }),
});

export type CartItemInputValues = z.infer<typeof cartItemInputSchema>;
export type CartPreviewRequestValues = z.infer<typeof cartPreviewRequestSchema>;
export type CartSetQuantityValues = z.infer<typeof cartSetQuantitySchema>;
export type GuestCartItemValues = z.infer<typeof guestCartItemSchema>;
export type GuestCartStorageValues = z.infer<typeof guestCartStorageSchema>;
