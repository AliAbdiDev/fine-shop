"use client";

import { useCategories } from "@/core/services/client/categories";
import { useAttributes } from "@/core/services/client/products";


import {
    getColorHex, getColorName, extractAttributeArray,
    normalizeValue,
    pickValues,
} from "./helpers";

import type { ColorOption, FilterOption } from "./filterTypes";

export interface CatalogFilterProps {
    categories: FilterOption[];
    colors: ColorOption[];
    materials: FilterOption[];
    sizes: FilterOption[];
    maxPrice: number;
}

export function useCatalogFilterProps(): CatalogFilterProps {
    const { data: categories } = useCategories();
    const { data: attributesData } = useAttributes({ enabled: true });

    const attributes = extractAttributeArray(attributesData);

    const colors: ColorOption[] = pickValues(attributes, "رنگ", "color", "colors")
        .map(normalizeValue)
        .filter((v) => v.slug)
        .map((v, index) => ({
            id: index + 1,
            name: getColorName(v.name),
            slug: v.slug,
            value: getColorHex(v.slug),
        }));

    const materials: FilterOption[] = pickValues(
        attributes,
        "جنس",
        "material",
        "materials",
    )
        .map(normalizeValue)
        .filter((v) => v.slug)
        .map((v, index) => ({
            id: index + 1,
            name: v.name,
            slug: v.slug,
            count: v.count,
        }));

    const sizes: FilterOption[] = pickValues(attributes, "سایز", "size", "sizes")
        .map(normalizeValue)
        .filter((v) => v.slug)
        .map((v, index) => ({
            id: index + 1,
            name: v.name,
            slug: v.slug,
            count: v.count,
        }));

    const filterCategories: FilterOption[] = (categories?.data ?? []).flatMap(
        (category) => {
            if (category.id == null) return [];
            return [
                {
                    id: category.id,
                    name: category.name,
                    slug: category.slug,
                },
            ];
        },
    );

    return {
        categories: filterCategories,
        colors,
        materials,
        sizes,
        maxPrice: 10_000_000,
    };
}