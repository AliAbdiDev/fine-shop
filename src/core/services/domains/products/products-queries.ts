"use client";

import { isNumber } from "@sindresorhus/is";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  type ProductPayload,
  type UpdateProductPayload,
} from "@/core/contracts/product";
import { useAuthSelector } from "@/core/states/auth";
import { type EntityId } from "@/core/types/entities.types";

import {
  createProduct,
  deleteProduct,
  deleteProductImage,
  fetchProductAttributes,
  fetchProductColors,
  fetchProductDetailById,
  fetchProducts,
  updateProduct,
  uploadProductImage,
} from "./products-api";
import {
  attributeKeys,
  colorKeys,
  PRODUCT_CACHE_TAGS,
  productKeys,
} from "./products-keys";
import { type ApiError } from "../../configs/fetcher/types/client.types";
import { unwrap } from "../../configs/fetcher/unwrap";
import { type ListParams } from "../../shared/keys";
import { revalidateTagWithTags } from "../../shared/revalidate-actions";

function revalidateProductSliders() {
  void revalidateTagWithTags(PRODUCT_CACHE_TAGS.priceAsc, { expire: 0 });
  void revalidateTagWithTags(PRODUCT_CACHE_TAGS.popular, { expire: 0 });
}

export const useCreateProduct = () => {
  const queryClient = useQueryClient();
  const token = useAuthSelector.useToken();

  return useMutation({
    mutationFn: async (payload: ProductPayload) =>
      unwrap(await createProduct(payload, token)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.lists() });
      revalidateProductSliders();
    },
    meta: {
      toastMessage: (error) => {
        const apiError = error as ApiError;

        if (
          apiError.code === "VALIDATION_ERROR" &&
          apiError.details?.name?.includes(
            "product model with this name already exists.",
          )
        ) {
          return "محصولی با این نام قبلا ایجاد شده است. نام محصول را عوض کنید.";
        }
        return null;
      },
    },
  });
};

export function useEditProduct({ id }: { id: EntityId | null }) {
  const token = useAuthSelector.useToken();
  const queryClient = useQueryClient();

  const isId = isNumber(id);

  return useMutation({
    mutationFn: async (payload: UpdateProductPayload) => {
      if (!isId) throw new Error("id is required");
      return unwrap(await updateProduct(id, payload, token));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.lists() });
      if (isId) {
        queryClient.invalidateQueries({ queryKey: productKeys.detail(id) });
      }
      revalidateProductSliders();
    },
  });
}

export const useUploadProductImage = () => {
  const token = useAuthSelector.useToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: EntityId;
      payload: FormData;
    }) => unwrap(await uploadProductImage(id, payload, token)),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: productKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: productKeys.detail(variables.id),
      });
      revalidateProductSliders();
    },
  });
};

export function useProducts(params: ListParams) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: async ({ signal }) => unwrap(await fetchProducts(params, { signal })),
  });
}

export function useInfiniteProducts(
  params: Omit<ListParams, "page">,
  options?: { enabled?: boolean; gcTime?: number },
) {
  return useInfiniteQuery({
    queryKey: productKeys.infinite(params),
    queryFn: async ({ pageParam = 1, signal }) =>
      unwrap(await fetchProducts({ ...params, page: pageParam }, { signal })),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.meta?.next ?? undefined,
    ...options,
  });
}

export function useProductDetail({
  id,
  enabled = true,
}: {
  id: EntityId | null;
  enabled?: boolean;
}) {
  const isId = isNumber(id);

  return useQuery({
    queryKey: isId ? productKeys.detail(id) : [],
    queryFn: async ({ signal }) => {
      if (!isId) throw new Error("id is required");
      return unwrap(await fetchProductDetailById(id, { signal }));
    },
    enabled: enabled && isId,
  });
}

export const useAttributes = ({ enabled = true }: { enabled?: boolean }) => {
  return useQuery({
    queryKey: attributeKeys.all(),
    queryFn: async ({ signal }) => unwrap(await fetchProductAttributes({ signal })),
    enabled,
  });
};

export const useRemoveImageProduct = () => {
  const token = useAuthSelector.useToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: EntityId) =>
      unwrap(await deleteProductImage(id, token)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.lists() });
    },
  });
};

export const useRemoveProduct = () => {
  const token = useAuthSelector.useToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: EntityId) => unwrap(await deleteProduct(id, token)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.lists() });
      revalidateProductSliders();
    },
  });
};

export const useColors = ({ enabled = true }: { enabled?: boolean } = {}) => {
  return useQuery({
    queryKey: colorKeys.all(),
    queryFn: async ({ signal }) => unwrap(await fetchProductColors({ signal })),
    enabled,
    staleTime: Infinity,
  });
};