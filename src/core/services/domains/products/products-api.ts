import {
  type ProductAttributeResponse,
  type ProductColorOption,
  type ProductDetailResponse,
  type ProductListItemResponse,
  type ProductPayload,
  type UpdateProductPayload,
} from "@/core/contracts/product";
import { type EntityId } from "@/core/types/entities.types";

import { type ProductSort } from "./products-types";
import { api } from "../../configs/api";
import {
  type DeleteRequestOptions,
  type RequestOptions,
} from "../../configs/fetcher/fetcher.types";
import { type PaginatedResponse } from "../../configs/fetcher/types/contract.types";
import { type ListParams } from "../../shared/keys";

const ATTRIBUTE_PRESERVE_KEYS = ["attributes"] as const;

export function fetchProducts(
  params: ListParams | (Omit<ListParams, "page"> & { page?: number }),
  options?: RequestOptions,
) {
  return api.get<PaginatedResponse<ProductListItemResponse>>("/product/", {
    ...options,
    params,
  });
}

export function fetchProductsBySort(
  sort: ProductSort,
  pageSize = 6,
  options?: RequestOptions,
) {
  return api.get<PaginatedResponse<ProductListItemResponse>>("/product/", {
    ...options,
    params: { sort, pageSize },
  });
}

export function fetchProductById(id: EntityId, options?: RequestOptions) {
  return api.get<ProductDetailResponse>(`/product/${id}/`, {
    preserveTransformKeys: ATTRIBUTE_PRESERVE_KEYS,
    ...options,
  });
}

export function fetchProductDetailById(id: EntityId, options?: RequestOptions) {
  return api.get<ProductDetailResponse>(`/product/${id}/`, {
    preserveTransformKeys: ATTRIBUTE_PRESERVE_KEYS,
    ...options,
  });
}

export function fetchProductAttributes(options?: RequestOptions) {
  return api.get<Array<ProductAttributeResponse>>("/product/types/", options);
}

export function createProduct(
  payload: ProductPayload,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.post<ProductDetailResponse>("/product/", payload, {
    timeout: 120_000,
    preserveTransformKeys: ATTRIBUTE_PRESERVE_KEYS,
    ...options,
    token,
  });
}

export function updateProduct(
  id: EntityId,
  payload: UpdateProductPayload,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.patch<ProductDetailResponse>(`/product/${id}/`, payload, {
    timeout: 120_000,
    preserveTransformKeys: ATTRIBUTE_PRESERVE_KEYS,
    ...options,
    token,
  });
}

export function uploadProductImage(
  id: EntityId,
  payload: FormData,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.patch<ProductDetailResponse>(`/product/${id}/`, payload, {
    timeout: 120_000,
    preserveTransformKeys: ATTRIBUTE_PRESERVE_KEYS,
    ...options,
    token,
  });
}

export function deleteProduct(
  id: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<ProductDetailResponse>(`/product/${id}/`, {
    ...options,
    token,
  });
}

export function deleteProductImage(
  id: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<ProductDetailResponse>(`/product/image/${id}/`, {
    ...options,
    token,
  });
}

export function fetchProductColors(options?: RequestOptions) {
  return api.get<Array<ProductColorOption>>("/product/color/", options);
}