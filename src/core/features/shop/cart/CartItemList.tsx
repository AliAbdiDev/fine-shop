"use client";

import { useCallback, useState } from "react";

import { notify } from "@/core/components/custom/notify";
import { Badge } from "@/core/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/core/components/ui/card";
import { type CartItemResponse } from "@/core/contracts/cart";
import {
  type CartMutationResult,
  type CartRemoveResult,
} from "@/core/features/shop/shared/cart-sync";
import { ERROR_MESSAGES } from "@/core/services/error-messages";
import { toPersianNum } from "@/core/utils/helpers";

import {
  computeDiscountPercent,
  getEffectiveUnitPrice,
  hasValidDiscount,
  isItemStockClamped,
  isItemUnavailable,
} from "./cart-ui-utils";
import { CartItemDesktop } from "./CartItemDesktop";
import { CartItemMobile } from "./CartItemMobile";
import { useDebouncedCartQuantity } from "./useDebouncedCartQuantity";

interface CartItemRowProps {
  item: CartItemResponse;
  onCommitQuantity: (
    variantId: CartItemResponse["variantId"],
    quantity: number,
  ) => Promise<CartMutationResult>;
  onRemoveItem: (
    variantId: CartItemResponse["variantId"],
  ) => Promise<CartRemoveResult>;
}

function CartItemRow({
  item,
  onCommitQuantity,
  onRemoveItem,
}: CartItemRowProps) {
  const [isRemoving, setIsRemoving] = useState(false);

  const unavailable = isItemUnavailable(item);
  const stockClamped = isItemStockClamped(item);
  const hasDiscount = hasValidDiscount(item.basePrice, item.discountedPrice);
  const discountPercent = computeDiscountPercent(
    item.basePrice,
    item.discountedPrice,
  );
  const effectivePrice = getEffectiveUnitPrice(
    item.basePrice,
    item.discountedPrice,
  );

  const { displayQuantity, increment, decrement } = useDebouncedCartQuantity({
    variantId: item.variantId,
    confirmedQuantity: item.quantity,
    maxStock: item.stock,
    disabled: unavailable || isRemoving,
    onCommitQuantity,
  });

  const handleRemove = useCallback(async () => {
    setIsRemoving(true);
    const result = await onRemoveItem(item.variantId);
    if (!result.ok) {
      setIsRemoving(false);
      notify.error(ERROR_MESSAGES.NETWORK_ERROR);
    }
  }, [item.variantId, onRemoveItem]);

  const sharedProps = {
    item,
    displayQuantity,
    effectivePrice,
    hasDiscount,
    discountPercent,
    isUnavailable: unavailable,
    isStockClamped: stockClamped,
    isRemoving,
    onIncrement: increment,
    onDecrement: decrement,
    onRemove: () => {
      void handleRemove();
    },
  };

  return (
    <li className="shrink-0">
      <CartItemMobile {...sharedProps} />
      <CartItemDesktop {...sharedProps} />
    </li>
  );
}

export interface CartItemListProps {
  items: CartItemResponse[];
  totalQuantity: number;
  onCommitQuantity: (
    variantId: CartItemResponse["variantId"],
    quantity: number,
  ) => Promise<CartMutationResult>;
  onRemoveItem: (
    variantId: CartItemResponse["variantId"],
  ) => Promise<CartRemoveResult>;
}

export function CartItemList({
  items,
  totalQuantity,
  onCommitQuantity,
  onRemoveItem,
}: CartItemListProps) {
  return (
    <section
      className="flex flex-col gap-4 tablet-sm:gap-5"
      aria-label="اقلام سبد خرید"
    >
      <Card className="border-border rounded-2xl border py-0 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between px-4 py-3.5 tablet-sm:px-6">
          <div className="flex items-center gap-2">
            <CardTitle className="font-vazir-bold text-base tablet-sm:text-lg">
              اقلام سبد خرید
            </CardTitle>
            <Badge variant="secondary" className="px-2.5 text-xs tabular-nums">
              {toPersianNum(totalQuantity)} کالا
            </Badge>
          </div>
        </CardHeader>
      </Card>

      <ul className="flex flex-col gap-4 tablet-sm:gap-5">
        {items.map((item) => (
          <CartItemRow
            key={item.variantId}
            item={item}
            onCommitQuantity={onCommitQuantity}
            onRemoveItem={onRemoveItem}
          />
        ))}
      </ul>
    </section>
  );
}
