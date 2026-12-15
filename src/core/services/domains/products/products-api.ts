import { type ProductTypeSchema } from "@/core/features/admin/shared/product-schema";
import {
  type ProductColors,
  type EntityId,
  type ProductAttributes,
  type ProductListItem,
  type ProductList,
} from "@/core/types/entities.types";

import { type ProductSort } from "./products-types";
import { api } from "../../configs/api";
import {
  type DeleteRequestOptions,
  type RequestOptions,
} from "../../configs/fetcher/fetcher.types";
import { type ListParams } from "../../shared/keys";

export function fetchProducts(
  params: ListParams | (Omit<ListParams, "page"> & { page?: number }),
  options?: RequestOptions,
) {
  return api.get<ProductList>("/product/", { ...options, params });
}

export function fetchProductsBySort(
  sort: ProductSort,
  pageSize = 6,
  options?: RequestOptions,
) {
  return api.get<ProductList>("/product/", {
    ...options,
    params: { sort, pageSize },
  });
}

export function fetchProductById(id: EntityId, options?: RequestOptions) {
  return api.get<ProductListItem>(`/product/${id}/`, options);
}

export function fetchProductAttributes(options?: RequestOptions) {
  return api.get<ProductAttributes>("/product/types/", options);
}

export function createProduct(
  payload: ProductTypeSchema,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.post<ProductListItem>("/product/", payload, {
    timeout: 120_000,
    ...options,
    token,
  });
}

export function updateProduct(
  id: EntityId,
  payload: ProductTypeSchema,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.patch<ProductListItem>(`/product/${id}/`, payload, {
    timeout: 120_000,
    ...options,
    token,
  });
}

export function deleteProduct(
  id: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<ProductListItem>(`/product/${id}/`, {
    ...options,
    token,
  });
}

export function deleteProductImage(
  id: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<ProductListItem>(`/product/image/${id}/`, {
    ...options,
    token,
  });
}


export function fetchProductColors(options?: RequestOptions) {
  return api.get<ProductColors>("/product/color/", options);
}