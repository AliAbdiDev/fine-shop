"use client";

import { useEffect, useState } from "react";

import { isNullOrUndefined, isNumber } from "@sindresorhus/is";

import { type ProductListItemResponse } from "@/core/contracts/product";
import { useDebounce } from "@/core/hooks/useDebounce";
import { usePaginationQuery } from "@/core/hooks/usePaginationQuery";
import {
  useProducts,
  useRemoveProduct,
} from "@/core/services/domains/products/products-queries";

type UseAdminProductsListOptions = {
  defaultPageSize?: number;
};

/**
 * Shared state, query, pagination, search, and delete logic for both
 * mobile and desktop admin product list views.
 */
export function useAdminProductsList(
  options: UseAdminProductsListOptions = {},
) {
  const { defaultPageSize = 10 } = options;
  const remove = useRemoveProduct();

  const [searchInput, setSearchInput] = useState("");
  const [deleteTarget, setDeleteTarget] =
    useState<ProductListItemResponse | null>(null);

  const search = useDebounce(searchInput.trim(), 300);

  const { page, size, setPagination } = usePaginationQuery({
    defaultSize: defaultPageSize,
    resetDeps: [search],
  });

  const { data, isPending } = useProducts({
    page,
    pageSize: size,
    search: search || undefined,
  });

  const products = data?.data.results ?? [];
  const totalPages = data?.data.totalPages;
  const rowCount = data?.data.count;

  useEffect(() => {
    if (
      !isPending &&
      isNumber(totalPages) &&
      totalPages > 0 &&
      page > totalPages
    ) {
      setPagination({ page: totalPages });
    }
  }, [isPending, totalPages, page, setPagination]);

  const confirmDelete = async () => {
    if (isNullOrUndefined(deleteTarget?.id)) return;
    const isLastItemOnNonFirstPage = products.length === 1 && page > 1;
    await remove.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
    if (isLastItemOnNonFirstPage) setPagination({ page: page - 1 });
  };

  return {
    products,
    totalPages,
    rowCount,
    searchInput,
    search,
    setSearchInput,
    page,
    size,
    setPagination,
    isPending,
    isRemoving: remove.isPending,
    isLoading: isPending || remove.isPending,
    remove,
    deleteTarget,
    setDeleteTarget,
    confirmDelete,
  };
}
