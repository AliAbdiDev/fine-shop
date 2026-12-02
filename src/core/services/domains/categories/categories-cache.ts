"use cache";

import "server-only";

import { cacheLife } from "next/cache";

import { type Categorys } from "@/core/types/entities.types";

import { fetchAllCategories } from "./categories-api";
import { CATEGORY_CACHE_TAGS } from "./categories-keys";
import { type ApiResult } from "../../configs/fetcher/types/client.types";
import { cacheTagWithTags } from "../../shared/cache-tags";

export async function getAllCategories(): Promise<ApiResult<Categorys>> {
  cacheTagWithTags(CATEGORY_CACHE_TAGS.all);
  cacheLife("max");

  return fetchAllCategories();
}
