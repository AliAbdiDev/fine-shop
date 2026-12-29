"use client";

import { useCallback, useEffect, useMemo } from "react";

import {
  isEmptyString,
  isPlainObject,
  isString,
  isUndefined,
} from "@sindresorhus/is";
import { useQuery } from "@tanstack/react-query";

import {
  type CartSnapshotResponse,
  EMPTY_CART_SNAPSHOT,
  type GuestCartItemRecord,
} from "@/core/contracts/cart";
import { isApiClientError } from "@/core/services/configs/fetcher/unwrap";
import { fetchSessionStatus } from "@/core/services/domains/auth/auth-api";
import {
  useCartQuery,
  useDeleteCartItemMutation,
  usePreviewCartQuery,
  useSetCartItemMutation,
} from "@/core/services/domains/cart/cart-queries";
import { useAuthSelector } from "@/core/states/auth";
import {
  getGuestTotalQuantity,
  toCartItemInputs,
  useGuestCartSelector,
} from "@/core/states/cart";
import { type EntityId } from "@/core/types/entities.types";

import { computeHeaderTotalQuantity } from "./cart-sync-utils";

const AUTH_SESSION_STATUS_KEY = ["auth", "session-status"] as const;

export type CartControllerOptions = {
  /**
   * When true, guest sessions fetch live server preview pricing and stock
   * for their localStorage items and reconcile the header badge total.
   */
  includePreview?: boolean;
};

export type CartMutationResult =
  | { ok: true; snapshot?: CartSnapshotResponse }
  | { ok: false; code?: string; error?: unknown };

export type CartRemoveResult =
  | { ok: true; snapshot?: CartSnapshotResponse }
  | { ok: false; error?: unknown };

export type CartControllerValue = {
  isSessionLoading: boolean;
  isSignedIn: boolean;
  isGuestHydrated: boolean;
  wasGuestExpired: boolean;
  dismissGuestExpired: () => void;
  guestItems: GuestCartItemRecord[];
  snapshot: CartSnapshotResponse | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  headerTotalQuantity: number;
  getItemQuantity: (variantId: EntityId) => number;
  setItemQuantity: (
    variantId: EntityId,
    quantity: number,
  ) => Promise<CartMutationResult>;
  removeItem: (variantId: EntityId) => Promise<CartRemoveResult>;
};

function extractErrorCode(error: unknown): string | undefined {
  if (isApiClientError(error)) {
    const code = error.apiError.code ?? error.code;
    return isString(code) ? code : undefined;
  }

  if (isPlainObject(error) && "code" in error && isString(error.code)) {
    return error.code;
  }

  return undefined;
}

/**
 * Resolves session sign-in status using hydrated auth state when available,
 * otherwise deduplicating `/api/auth/session` via React Query.
 */
export function useCartSessionStatus() {
  const token = useAuthSelector.useToken();
  const tokenIsHydrated = useAuthSelector.useTokenIsHydrated();

  const sessionQuery = useQuery({
    queryKey: AUTH_SESSION_STATUS_KEY,
    queryFn: ({ signal }) => fetchSessionStatus(signal),
    enabled: !tokenIsHydrated,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const isSignedIn = tokenIsHydrated
    ? isString(token) && !isEmptyString(token)
    : Boolean(sessionQuery.data?.isSignedIn);
  const isSessionLoading = !tokenIsHydrated && sessionQuery.isPending;

  return {
    isSignedIn,
    isSessionLoading,
  };
}

/**
 * Auth-aware cart controller shared across header badge, PDP, and cart page.
 */
export function useCartController({
  includePreview = false,
}: CartControllerOptions = {}): CartControllerValue {
  const { isSignedIn, isSessionLoading } = useCartSessionStatus();

  const guestItems = useGuestCartSelector.useItems();
  const isGuestHydrated = useGuestCartSelector.useIsHydrated();
  const wasGuestExpired = useGuestCartSelector.useWasExpired();
  const previewTotalQuantity = useGuestCartSelector.usePreviewTotalQuantity();
  const dismissGuestExpired = useGuestCartSelector.useDismissExpired();
  const setGuestItemQuantity = useGuestCartSelector.useSetItemQuantity();
  const removeGuestItem = useGuestCartSelector.useRemoveItem();
  const setPreviewTotalQuantity =
    useGuestCartSelector.useSetPreviewTotalQuantity();

  const guestItemInputs = useMemo(
    () => toCartItemInputs(guestItems),
    [guestItems],
  );
  const guestTotalQuantity = useMemo(
    () => getGuestTotalQuantity(guestItems),
    [guestItems],
  );

  const cartQuery = useCartQuery({ enabled: isSignedIn });
  const shouldFetchPreview =
    !isSessionLoading &&
    !isSignedIn &&
    includePreview &&
    guestItems.length > 0;
  const previewQuery = usePreviewCartQuery({
    items: guestItemInputs,
    enabled: shouldFetchPreview,
  });

  const setCartItemMutation = useSetCartItemMutation();
  const deleteCartItemMutation = useDeleteCartItemMutation();

  useEffect(() => {
    if (!shouldFetchPreview) {
      return;
    }

    if (!isUndefined(previewQuery.data)) {
      setPreviewTotalQuantity(previewQuery.data.summary.totalQuantity);
    }
  }, [previewQuery.data, setPreviewTotalQuantity, shouldFetchPreview]);

  const headerTotalQuantity = computeHeaderTotalQuantity({
    isSignedIn,
    serverTotalQuantity: cartQuery.data?.summary.totalQuantity,
    previewTotalQuantity,
    guestTotalQuantity,
  });

  let snapshot: CartSnapshotResponse | null = null;
  if (isSignedIn) {
    snapshot = cartQuery.data ?? null;
  } else if (guestItems.length === 0) {
    snapshot = EMPTY_CART_SNAPSHOT;
  } else if (includePreview) {
    snapshot = previewQuery.data ?? null;
  }

  const isLoading = isSignedIn
    ? cartQuery.isLoading
    : shouldFetchPreview
      ? previewQuery.isLoading
      : false;

  const isError = isSignedIn
    ? cartQuery.isError
    : shouldFetchPreview
      ? previewQuery.isError
      : false;

  const error = isSignedIn
    ? cartQuery.error
    : shouldFetchPreview
      ? previewQuery.error
      : null;

  const { refetch: refetchCart } = cartQuery;
  const { refetch: refetchPreview } = previewQuery;

  const refetch = useCallback(() => {
    if (isSignedIn) {
      void refetchCart();
      return;
    }

    if (shouldFetchPreview) {
      void refetchPreview();
    }
  }, [isSignedIn, refetchCart, refetchPreview, shouldFetchPreview]);

  const getItemQuantity = useCallback(
    (variantId: EntityId): number => {
      if (isSignedIn) {
        const serverItem = cartQuery.data?.items.find(
          (item) => item.variantId === variantId,
        );
        return serverItem?.quantity ?? 0;
      }

      const guestItem = guestItems.find(
        (item) => item.variant_id === variantId,
      );
      return guestItem?.quantity ?? 0;
    },
    [cartQuery.data?.items, guestItems, isSignedIn],
  );

  const setItemQuantity = useCallback(
    async (
      variantId: EntityId,
      quantity: number,
    ): Promise<CartMutationResult> => {
      if (isSignedIn) {
        try {
          const nextSnapshot = await setCartItemMutation.mutateAsync({
            variantId,
            quantity,
          });
          return { ok: true, snapshot: nextSnapshot };
        } catch (err) {
          return {
            ok: false,
            code: extractErrorCode(err),
            error: err,
          };
        }
      }

      const result = setGuestItemQuantity(variantId, quantity);
      if (!result.ok) {
        return { ok: false, code: result.code };
      }

      return { ok: true };
    },
    [isSignedIn, setCartItemMutation, setGuestItemQuantity],
  );

  const removeItem = useCallback(
    async (variantId: EntityId): Promise<CartRemoveResult> => {
      if (isSignedIn) {
        try {
          const nextSnapshot =
            await deleteCartItemMutation.mutateAsync(variantId);
          return { ok: true, snapshot: nextSnapshot };
        } catch (err) {
          return { ok: false, error: err };
        }
      }

      removeGuestItem(variantId);
      return { ok: true };
    },
    [deleteCartItemMutation, isSignedIn, removeGuestItem],
  );

  return {
    isSessionLoading,
    isSignedIn,
    isGuestHydrated,
    wasGuestExpired,
    dismissGuestExpired,
    guestItems,
    snapshot,
    isLoading,
    isError,
    error,
    refetch,
    headerTotalQuantity,
    getItemQuantity,
    setItemQuantity,
    removeItem,
  };
}
