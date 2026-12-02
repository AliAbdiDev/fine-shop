export type ProductSort =
  | "price_asc"
  | "price_desc"
  | "popular"

export interface ProductQueryParams {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  pageSize?: number;
  sort?: ProductSort;
  attributes?: Record<string, string>;
}
