import {
  type EntityId,
  type ProductAttributes,
  type ProductDetail,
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
  return api.get<undefined, ProductList>("/product/", {
    ...options,
    params: { sort, pageSize },
  });
}

export function fetchProductById(id: EntityId, options?: RequestOptions) {
  return api.get<ProductDetail>(`/product/${id}/`, options);
}

export function fetchProductAttributes(options?: RequestOptions) {
  return api.get<ProductAttributes>("/product/types/", options);
}

export function createProduct(
  payload: FormData,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.post<void, ProductDetail, FormData>("/product/", payload, {
    timeout: 120_000,
    ...options,
    token,
  });
}

export function updateProduct(
  id: EntityId,
  payload: FormData,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.patch<ProductDetail, ProductDetail, FormData>(
    `/product/${id}/`,
    payload,
    {
      timeout: 30_000,
      ...options,
      token,
    },
  );
}

export function deleteProduct(
  id: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<ProductDetail, ProductDetail>(`/product/${id}/`, {
    ...options,
    token,
  });
}

export function deleteProductImage(
  id: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<ProductDetail, ProductDetail>(`/product/image/${id}/`, {
    ...options,
    token,
  });
}
