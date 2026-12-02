import "server-only";

import { cacheTag } from "next/cache";

import { type CategoryCacheTag } from "../domains/categories/categories-keys";
import { type ProductCacheTag } from "../domains/products/products-keys";

export type CacheTag = ProductCacheTag | CategoryCacheTag;

/** Register a typed Next.js cache tag inside a `"use cache"` scope. */
export const cacheTagWithTags = (tag: CacheTag) => cacheTag(tag);
