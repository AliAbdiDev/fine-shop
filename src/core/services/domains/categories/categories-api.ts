import { type Categories, type Category } from "@/core/contracts/category";

import { api } from "../../configs/api";
import { type RequestOptions } from "../../configs/fetcher/fetcher.types";
import { type ApiResult } from "../../configs/fetcher/types/client.types";
import { type PaginatedResponse } from "../../configs/fetcher/types/contract.types";
import { type ListParams } from "../../shared/keys";

const ALL_CATEGORIES_PAGE_SIZE = 100;

export function fetchCategoriesPage(
  params: ListParams,
  options?: RequestOptions,
) {
  return api.get<PaginatedResponse<Category>>("/product/category/", {
    ...options,
    params,
  });
}

export async function fetchAllCategories(
  options?: RequestOptions,
): Promise<ApiResult<Categories>> {
  const first = await fetchCategoriesPage(
    {
      page: 1,
      pageSize: ALL_CATEGORIES_PAGE_SIZE,
    },
    options,
  );

  if (!first.ok) return first;
  if (!first.data) {
    return {
      ok: true,
      status: first.status,
      statusText: first.statusText,
      data: [],
    };
  }

  const totalPages = first.data.totalPages ?? 1;

  if (totalPages <= 1) {
    return {
      ok: true,
      status: first.status,
      statusText: first.statusText,
      data: first.data.results,
    };
  }

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetchCategoriesPage(
        {
          page: i + 2,
          pageSize: ALL_CATEGORIES_PAGE_SIZE,
        },
        options,
      ),
    ),
  );

  const failed = rest.find((res) => !res.ok);

  if (failed) return failed;

  const results = [
    ...first.data.results,
    ...rest.flatMap((res) => (res.ok && res.data ? res.data.results : [])),
  ];

  return {
    ok: true,
    status: first.status,
    statusText: first.statusText,
    data: results,
  };
}
