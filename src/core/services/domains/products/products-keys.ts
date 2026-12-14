import { createKeys } from "../../shared/keys";

export const productKeys = createKeys("product");
export const attributeKeys = createKeys("attribute");
export const colorKeys = createKeys("product-colors");
export const PRODUCT_CACHE_TAGS = {
  priceAsc: "product:price_asc",
  popular: "product:popular",
} as const;

export type ProductCacheTag =
  (typeof PRODUCT_CACHE_TAGS)[keyof typeof PRODUCT_CACHE_TAGS];

