"use cache";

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
  try {
    const res = await fetchProductsBySort(sort, 6);

    if (res.ok && res.data) {
      cacheTagWithTags(tag);
      cacheLife("weeks");
      return res;
    }

    return { ok: false, data: [] } as const;
  } catch {
    return { ok: false, data: [] } as const;
  }
}

export const productsAsc = async () =>
  fetchCachedProductSlider("price_asc", PRODUCT_CACHE_TAGS.priceAsc);

export const productsPopular = async () =>
  fetchCachedProductSlider("popular", PRODUCT_CACHE_TAGS.popular);
