"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { isNumber } from "@sindresorhus/is";

import { notify } from "@/core/components/custom/notify";
import {
  CART_QUANTITY_DEBOUNCE_MS,
  CART_UX_COPY,
  type CartItemResponse,
} from "@/core/contracts/cart";
import { type CartMutationResult } from "@/core/features/shop/shared/cart-sync";

import {
  clampQuantityMin,
  createQuantityDebouncer,
  type QuantityDebouncer,
  resolveQuantityAfterError,
} from "./cart-ui-utils";

export type UseDebouncedCartQuantityParams = {
  variantId: CartItemResponse["variantId"];
  confirmedQuantity: number;
  maxStock: number;
  disabled?: boolean;
  onCommitQuantity: (
    variantId: CartItemResponse["variantId"],
    quantity: number,
  ) => Promise<CartMutationResult>;
};

export type UseDebouncedCartQuantityResult = {
  displayQuantity: number;
  isUpdating: boolean;
  increment: () => void;
  decrement: () => void;
};

/**
 * Manages optimistic stepper state and coalesces rapid quantity edits into a
 * single debounced update request per variant row.
 */
export function useDebouncedCartQuantity({
  variantId,
  confirmedQuantity,
  maxStock,
  disabled = false,
  onCommitQuantity,
}: UseDebouncedCartQuantityParams): UseDebouncedCartQuantityResult {
  const [displayQuantity, setDisplayQuantity] = useState(confirmedQuantity);
  const [isUpdating, setIsUpdating] = useState(false);

  const displayQuantityRef = useRef(confirmedQuantity);
  const lastConfirmedRef = useRef(confirmedQuantity);
  const latestRequestIdRef = useRef(0);
  const onCommitRef = useRef(onCommitQuantity);
  const variantIdRef = useRef(variantId);
  const disabledRef = useRef(disabled);
  const hasPendingRef = useRef(false);
  const debouncerRef = useRef<QuantityDebouncer | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    disabledRef.current = disabled;
    if (disabled) {
      debouncerRef.current?.cancel();
      hasPendingRef.current = false;
    }
  }, [disabled]);

  useEffect(() => {
    onCommitRef.current = onCommitQuantity;
  }, [onCommitQuantity]);

  useEffect(() => {
    variantIdRef.current = variantId;
  }, [variantId]);

  useEffect(() => {
    displayQuantityRef.current = displayQuantity;
  }, [displayQuantity]);

  const commitQuantity = useCallback(async (finalQuantity: number) => {
    if (disabledRef.current) {
      return;
    }

    const requestId = ++latestRequestIdRef.current;

    if (isMountedRef.current) {
      setIsUpdating(true);
    }

    const result = await onCommitRef.current(
      variantIdRef.current,
      finalQuantity,
    );

    if (!isMountedRef.current || requestId !== latestRequestIdRef.current) {
      return;
    }

    setIsUpdating(false);

    if (!result.ok) {
      const hasPending =
        hasPendingRef.current || (debouncerRef.current?.hasPending() ?? false);
      if (!hasPending && requestId === latestRequestIdRef.current) {
        const rollbackQuantity = resolveQuantityAfterError(
          lastConfirmedRef.current,
        );
        displayQuantityRef.current = rollbackQuantity;
        setDisplayQuantity(rollbackQuantity);
        notify.error(CART_UX_COPY.NETWORK_ERROR);
      }
      return;
    }

    const serverItem = result.snapshot?.items.find(
      (entry) => entry.variantId === variantIdRef.current,
    );
    const nextConfirmedQuantity = serverItem
      ? serverItem.quantity
      : finalQuantity;

    lastConfirmedRef.current = nextConfirmedQuantity;

    const hasPending =
      hasPendingRef.current || (debouncerRef.current?.hasPending() ?? false);
    if (!hasPending) {
      displayQuantityRef.current = nextConfirmedQuantity;
      setDisplayQuantity(nextConfirmedQuantity);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const debouncer = createQuantityDebouncer((finalQuantity) => {
      hasPendingRef.current = false;
      void commitQuantity(finalQuantity);
    }, CART_QUANTITY_DEBOUNCE_MS);
    debouncerRef.current = debouncer;

    return () => {
      isMountedRef.current = false;
      debouncer.cancel();
      hasPendingRef.current = false;
      debouncerRef.current = null;
    };
  }, [commitQuantity]);

  // Keep local display synced with confirmed server or guest state when idle.
  useEffect(() => {
    lastConfirmedRef.current = confirmedQuantity;
    const hasPending = debouncerRef.current?.hasPending() ?? false;
    if (!hasPending && !isUpdating) {
      displayQuantityRef.current = confirmedQuantity;
      setDisplayQuantity(confirmedQuantity);
    }
  }, [confirmedQuantity, isUpdating]);

  const scheduleNextQuantity = useCallback(
    (rawNextQuantity: number) => {
      if (disabled) {
        return;
      }

      let bounded = clampQuantityMin(rawNextQuantity);
      if (isNumber(maxStock) && Number.isFinite(maxStock) && maxStock > 0) {
        bounded = Math.min(bounded, Math.trunc(maxStock));
      }

      const hasPending = debouncerRef.current?.hasPending() ?? false;
      if (bounded === displayQuantityRef.current && !hasPending) {
        return;
      }

      displayQuantityRef.current = bounded;
      setDisplayQuantity(bounded);
      hasPendingRef.current = true;
      debouncerRef.current?.schedule(bounded);
    },
    [disabled, maxStock],
  );

  const increment = useCallback(() => {
    scheduleNextQuantity(displayQuantityRef.current + 1);
  }, [scheduleNextQuantity]);

  const decrement = useCallback(() => {
    scheduleNextQuantity(displayQuantityRef.current - 1);
  }, [scheduleNextQuantity]);

  return {
    displayQuantity,
    isUpdating,
    increment,
    decrement,
  };
}
