import "server-only";
import { cacheLife } from "next/cache";

import { fetchProductsBySort } from "./products-api";
import { PRODUCT_CACHE_TAGS, type ProductCacheTag } from "./products-keys";
import { type ProductSort } from "./products-types";
import { cacheTagWithTags } from "../../shared/cache-tags";

async function fetchCachedProductSlider(
  sort: ProductSort,
  tag: ProductCacheTag,
) {
  "use cache";

  const res = await fetchProductsBySort(sort, 6);

  if (!res.ok || !res.data) {
    throw new Error("Failed to fetch product slider"); // This will trigger the catch block in the calling function
  }

  cacheTagWithTags(tag);
  cacheLife("weeks");
  return res;
}

export async function productsAsc() {
  try {
    return await fetchCachedProductSlider("price_asc", PRODUCT_CACHE_TAGS.priceAsc);
  } catch { /* empty */ }
}

export async function productsPopular() {
  try {
    return await fetchCachedProductSlider("popular", PRODUCT_CACHE_TAGS.popular);
  } catch { /* empty */ }
}