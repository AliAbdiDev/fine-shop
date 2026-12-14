import {
    createLoader,
    parseAsArrayOf,
    parseAsInteger,
    parseAsString,
    parseAsStringLiteral,
    type inferParserType,
    type UrlKeys,
} from "nuqs/server";

export const SORT_OPTIONS = ["descending", "popular"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const filterParsers = {
    min_price: parseAsInteger,
    max_price: parseAsInteger,
    sort: parseAsStringLiteral(SORT_OPTIONS),
    category: parseAsString,
    search: parseAsString,
    color: parseAsArrayOf(parseAsString),
    material: parseAsArrayOf(parseAsString),
    size: parseAsArrayOf(parseAsString),
};

export const filterUrlKeys = {
    color: "color",
    material: "material",
    size: "size",
} as const satisfies UrlKeys<typeof filterParsers>;

export type FilterValues = inferParserType<typeof filterParsers>;
export type ArrayFilterKey = keyof typeof filterUrlKeys;
export type ApiQuery = Record<string, string>;

export const loadFilterSearchParams = createLoader(filterParsers, {
    urlKeys: filterUrlKeys,
});

export function buildApiQuery(
    filters: FilterValues,
    initialCategory?: string,
): ApiQuery {
    const query: ApiQuery = {};

    const category = initialCategory ?? filters.category;
    if (category) query.category = category;
    if (filters.sort) query.sort = filters.sort;
    if (filters.search) query.search = filters.search;
    if (filters.min_price != null) query.min_price = String(filters.min_price);
    if (filters.max_price != null) query.max_price = String(filters.max_price);

    if (filters.color?.length) {
        query[filterUrlKeys.color] = filters.color.join(",");
    }
    if (filters.material?.length) {
        query[filterUrlKeys.material] = filters.material.join(",");
    }
    if (filters.size?.length) {
        query[filterUrlKeys.size] = filters.size.join(",");
    }

    return query;
}

export function countActiveFilters(filters: FilterValues): number {
    let count = 0;

    if (filters.min_price != null) count += 1;
    if (filters.max_price != null) count += 1;
    if (filters.color?.length) count += 1;
    if (filters.material?.length) count += 1;
    if (filters.size?.length) count += 1;

    return count;
}

export function hasAnyQueryParam(filters: FilterValues): boolean {
    return (
        countActiveFilters(filters) > 0 ||
        Boolean(filters.sort || filters.search || filters.category)
    );
}