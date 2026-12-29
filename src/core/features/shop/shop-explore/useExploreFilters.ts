"use client";

import { useCallback, useMemo } from "react";

import { useQueryStates } from "nuqs";

import { useAttributes } from "@/core/services/domains/products/products-queries";
import { type EntityId } from "@/core/types/entities.types";

import { type RawColorAttribute } from "./colorPalette";
import {
  type ArrayFilterKey,
  buildApiQuery,
  countActiveFilters,
  filterParsers,
  filterUrlKeys,
  type SortOption,
} from "./filterSearchParams";

/* ─────────────────────────────────────────────
   Shared Filter Types
   ───────────────────────────────────────────── */

export interface FilterOption {
  id: EntityId;
  name: string;
  slug: string;
  count?: number;
}

export type ColorOption = RawColorAttribute;

/* ─────────────────────────────────────────────
   Attribute Extraction Helpers (Feature-local)
   ───────────────────────────────────────────── */

type RawAttrValue =
  | string
  | number
  | {
    name?: string;
    label?: string;
    slug?: string;
    value?: string;
    count?: number;
  };

interface AttributeGroup {
  key: string;
  values: RawAttrValue[];
}

function extractAttributeArray(input: unknown): AttributeGroup[] {
  if (Array.isArray(input)) return input as AttributeGroup[];
  if (input && typeof input === "object") {
    const obj = input as Record<string, unknown>;
    for (const key of ["data", "results", "attributes", "items", "list"]) {
      if (Array.isArray(obj[key])) return obj[key] as AttributeGroup[];
    }
  }
  return [];
}

function normalizeValue(raw: RawAttrValue): {
  name: string;
  slug: string;
  count?: number;
} {
  if (raw == null) return { name: "", slug: "" };
  if (typeof raw === "string" || typeof raw === "number") {
    const v = String(raw);
    return { name: v, slug: v };
  }
  const name = raw.name ?? raw.label ?? raw.value ?? raw.slug ?? "";
  const slug = raw.slug ?? raw.value ?? raw.name ?? raw.label ?? "";
  return { name, slug, count: raw.count };
}

function matchKey(a: string, b: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\s\u200c_\\-]+/g, "")
      .trim();
  return norm(a) === norm(b);
}

function pickValues(
  attributes: AttributeGroup[],
  ...aliases: string[]
): RawAttrValue[] {
  const group = attributes.find((a) =>
    aliases.some((alias) => matchKey(a.key, alias)),
  );
  return Array.isArray(group?.values) ? group.values : [];
}

function mapAttributeOptions(
  attributes: AttributeGroup[],
  ...aliases: string[]
): FilterOption[] {
  return pickValues(attributes, ...aliases)
    .map(normalizeValue)
    .filter((v) => v.slug)
    .map((v, index) => ({
      id: index + 1,
      name: v.name,
      slug: v.slug,
      count: v.count,
    }));
}

/* ─────────────────────────────────────────────
   URL Filter Hook
   ───────────────────────────────────────────── */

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

/* ─────────────────────────────────────────────
   Catalog Filter Data Hook
   ───────────────────────────────────────────── */

export function useCatalogFilterProps() {
  const { data: attributesData } = useAttributes({ enabled: true });

  return useMemo(() => {
    const attributes = extractAttributeArray(attributesData?.data.results);

    const colors: ColorOption[] = pickValues(
      attributes,
      "رنگ",
      "color",
      "colors",
    )
      .map(normalizeValue)
      .filter((v) => v.slug)
      .map((v, index) => ({
        id: index + 1,
        name: v.name,
        slug: v.slug,
      }));

    const materials = mapAttributeOptions(
      attributes,
      "جنس",
      "material",
      "materials",
    );
    const sizes = mapAttributeOptions(attributes, "سایز", "size", "sizes");

    return {
      colors,
      materials,
      sizes,
      maxPrice: 10_000_000,
    };
  }, [attributesData?.data.results]);
}
