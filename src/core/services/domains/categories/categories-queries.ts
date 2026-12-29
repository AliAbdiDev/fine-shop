"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { fetchAllCategories, fetchCategoriesPage } from "./categories-api";
import { categoryKeys } from "./categories-keys";
import { type CategoriesSelectResult } from "./categories-types";
import { unwrap } from "../../configs/fetcher/unwrap";
import { type ListParams } from "../../shared/keys";

export function useCategoriesInfiniteSelect(
  params: ListParams,
): CategoriesSelectResult {
  const query = useInfiniteQuery({
    queryKey: categoryKeys.list._ctx.page(params).queryKey,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const full = { ...params, page: pageParam };
      const res = await fetchCategoriesPage(full, { signal });
      const success = unwrap(res);

      return {
        items: success.data.results,
        nextPage:
          success.data.page < success.data.totalPages
            ? success.data.page + 1
            : null,
      };
    },
    getNextPageParam: (last) => last.nextPage,
    select: (data) => data.pages.flatMap((p) => p.items),
  });

  return {
    isFetched: query.isFetched,
    options: query.data?.map((c) => ({ label: c.name, value: String(c.id) })) ?? [],
    isLoading: query.isLoading,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: query.hasNextPage,
    onLoadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) {
        void query.fetchNextPage();
      }
    },
  };
}

export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.all.queryKey,
    queryFn: async ({ signal }) => unwrap(await fetchAllCategories({ signal })),
    staleTime: Infinity,
  });
}
