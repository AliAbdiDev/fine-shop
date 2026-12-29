"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  type CartItemInput,
  type CartMergeResponse,
  type CartSnapshotResponse,
} from "@/core/contracts/cart";
import { type EntityId } from "@/core/types/entities.types";

import {
  actionDeleteCartItem,
  actionGetCart,
  actionMergeCart,
  actionSetCartItemQuantity,
} from "./cart-actions";
import { previewCart, unwrapCartEnvelope } from "./cart-api";
import { cartKeys } from "./cart-keys";
import {
  type CartQueryOptions,
  type PreviewCartQueryOptions,
  type SetCartItemMutationVariables,
} from "./cart-types";
import { unwrap } from "../../configs/fetcher/unwrap";

function serializePreviewSignature(items: CartItemInput[]): string {
  return items.map((item) => `${item.variantId}:${item.quantity}`).join(",");
}

export function useCartQuery({ enabled = true }: CartQueryOptions = {}) {
  return useQuery({
    queryKey: cartKeys.snapshot.queryKey,
    queryFn: async () => unwrap(await actionGetCart()).data,
    refetchOnWindowFocus: true,
    enabled,
  });
}

export function usePreviewCartQuery({
  items,
  enabled = true,
}: PreviewCartQueryOptions) {
  const signature = serializePreviewSignature(items);

  return useQuery({
    queryKey: cartKeys.preview(signature).queryKey,
    queryFn: async ({ signal }) => {
      const res = unwrap(await previewCart(items, { signal }));
      return unwrapCartEnvelope(res.data);
    },
    enabled: enabled && items.length > 0,
    placeholderData: keepPreviousData,
  });
}

export function usePreviewCartMutation() {
  return useMutation({
    mutationFn: async (items: CartItemInput[]): Promise<CartSnapshotResponse> => {
      const res = unwrap(await previewCart(items));
      return unwrapCartEnvelope(res.data);
    },
    meta: {
      successToast: false,
      muteErrorToast: true,
    },
  });
}

export function useSetCartItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      variantId,
      quantity,
    }: SetCartItemMutationVariables): Promise<CartSnapshotResponse> =>
      unwrap(await actionSetCartItemQuantity(variantId, quantity)).data,
    onSuccess: (snapshot) => {
      queryClient.setQueryData<CartSnapshotResponse>(
        cartKeys.snapshot.queryKey,
        snapshot,
      );
    },
    meta: {
      successToast: false,
      muteErrorToast: true,
    },
  });
}

export function useDeleteCartItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (variantId: EntityId): Promise<CartSnapshotResponse> =>
      unwrap(await actionDeleteCartItem(variantId)).data,
    onSuccess: (snapshot) => {
      queryClient.setQueryData<CartSnapshotResponse>(
        cartKeys.snapshot.queryKey,
        snapshot,
      );
    },
    meta: {
      successToast: false,
      muteErrorToast: true,
    },
  });
}

export function useMergeCartMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (items: CartItemInput[]): Promise<CartMergeResponse> =>
      unwrap(await actionMergeCart(items)).data,
    onSuccess: (result) => {
      queryClient.setQueryData<CartSnapshotResponse>(
        cartKeys.snapshot.queryKey,
        result.cart,
      );
    },
    meta: {
      successToast: false,
      muteErrorToast: true,
    },
  });
}
