"use client";

import { useCallback, useMemo } from "react";

import { useQueryStates } from "nuqs";

import {
  buildApiQuery,
  countActiveFilters,
  filterParsers,
  filterUrlKeys,
  type ArrayFilterKey,
  type SortOption,
} from "./filterSearchParams";

export function useFilters(initialCategory?: string) {
  const [filters, setFilters] = useQueryStates(filterParsers, {
    urlKeys: filterUrlKeys,
    shallow: true,
    history: "replace",
    scroll: false,
  });

  const apiQuery = useMemo(
    () => buildApiQuery(filters, initialCategory),
    [filters, initialCategory],
  );

  const activeCount = useMemo(() => countActiveFilters(filters), [filters]);

  const toggleArray = useCallback(
    (key: ArrayFilterKey, value: string) => {
      setFilters((prev) => {
        const current = prev[key] ?? [];
        const next = current.includes(value)
          ? current.filter((item) => item !== value)
          : [...current, value];

        return { [key]: next.length > 0 ? next : null };
      });
    },
    [setFilters],
  );

  const setPriceRange = useCallback(
    (minPrice: number | null, maxPrice: number | null) => {
      setFilters({
        min_price: minPrice,
        max_price: maxPrice,
      });
    },
    [setFilters],
  );

  const setSort = useCallback(
    (sort: SortOption | null) => {
      setFilters((prev) => ({
        sort: prev.sort === sort ? null : sort,
      }));
    },
    [setFilters],
  );

  const clearFilters = useCallback(() => {
    setFilters({
      min_price: null,
      max_price: null,
      color: null,
      material: null,
      size: null,
    });
  }, [setFilters]);

  return {
    filters,
    apiQuery,
    activeCount,
    setFilters,
    toggleArray,
    setPriceRange,
    setSort,
    clearFilters,
  };
}
