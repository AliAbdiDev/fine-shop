import { createKeys } from "../../shared/keys";

export const categoryKeys = createKeys("category");

export const CATEGORY_CACHE_TAGS = {
  all: "categories",
} as const;

export type CategoryCacheTag =
  (typeof CATEGORY_CACHE_TAGS)[keyof typeof CATEGORY_CACHE_TAGS];
