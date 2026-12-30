"use client";

import { type Route } from "next";

import Link from "next/link";

import { cn } from "cn";
import { Package, Trash2 } from "lucide-react";

import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { ROUTES } from "@/core/constants/misc";
import {
  CART_UX_COPY,
  type CartItemResponse,
} from "@/core/contracts/cart";
import { toPersianNum } from "@/core/utils/helpers";

import {
  CartColorSwatch,
  CartDiscountBadge,
  CartUnavailableBadge,
} from "./CartColorSwatch";
import { CartInlineAlert } from "./CartInlineAlert";
import { CartQuantityStepper } from "./CartQuantityStepper";

export interface CartItemViewProps {
  item: CartItemResponse;
  displayQuantity: number;
  effectivePrice: number;
  hasDiscount: boolean;
  discountPercent: number;
  isUnavailable: boolean;
  isStockClamped: boolean;
  isRemoving: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
}

export function CartItemDesktop({
  item,
  displayQuantity,
  effectivePrice,
  hasDiscount,
  discountPercent,
  isUnavailable,
  isStockClamped,
  isRemoving,
  onIncrement,
  onDecrement,
  onRemove,
}: CartItemViewProps) {
  const productHref = `${ROUTES.SHOP}/${item.productId}` as Route;
  const attributeEntries = Object.entries(item.attributes ?? {});
  const hasMeta = Boolean(item.color) || attributeEntries.length > 0;
  const isMaxReached =
    !isUnavailable &&
    Number.isFinite(item.stock) &&
    item.stock > 0 &&
    displayQuantity >= item.stock;

  return (
    <article
      className={cn(
        "bg-card hidden rounded-2xl border p-5 shadow-xs tablet:block",
        isUnavailable ? "border-destructive/30" : "border-border",
      )}
    >
      <div className="flex items-start gap-4">
        <Link
          href={productHref}
          className={cn(
            "bg-muted border-border relative size-24 shrink-0 overflow-hidden rounded-xl border transition-opacity hover:opacity-90",
            isUnavailable && "opacity-60 grayscale",
          )}
        >
          {item.image?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image.url}
              alt={item.image.alt || item.title}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="text-muted-foreground flex h-full w-full items-center justify-center">
              <Package className="size-8 stroke-[1.5]" aria-hidden="true" />
            </div>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link
                href={productHref}
                className={cn(
                  "font-vazir-bold line-clamp-2 text-base leading-snug transition-colors",
                  isUnavailable
                    ? "text-muted-foreground"
                    : "text-foreground hover:text-primary",
                )}
              >
                {item.title}
              </Link>

              {isUnavailable ? (
                <CartUnavailableBadge />
              ) : hasDiscount ? (
                <CartDiscountBadge percent={discountPercent} />
              ) : null}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRemove}
              loading={isRemoving}
              aria-label={`حذف ${item.title} از سبد خرید`}
              className={cn(
                "size-9 shrink-0 rounded-xl",
                isUnavailable
                  ? "bg-destructive/10 text-destructive hover:bg-destructive/20"
                  : "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
              )}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>

          {hasMeta && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {item.color && <CartColorSwatch color={item.color} />}

              {item.color && attributeEntries.length > 0 && (
                <span aria-hidden="true" className="text-border text-xs">
                  |
                </span>
              )}

              {attributeEntries.map(([key, value]) => (
                <Badge
                  key={key}
                  variant="secondary"
                  className="max-w-full rounded-full px-2.5 py-0.5 text-xs font-normal"
                >
                  <span className="text-muted-foreground">{key}:</span>
                  <span className="truncate">{value}</span>
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border-border mt-4 flex items-center justify-between gap-4 border-t pt-4">
        <div className="flex flex-wrap items-center gap-3">
          <CartQuantityStepper
            quantity={displayQuantity}
            maxStock={item.stock}
            disabled={isUnavailable || isRemoving}
            isUnavailable={isUnavailable}
            itemTitle={item.title}
            onIncrement={onIncrement}
            onDecrement={onDecrement}
          />

          {isMaxReached && !isStockClamped && (
            <span className="text-muted-foreground text-xs">
              حداکثر موجودی ({toPersianNum(item.stock)})
            </span>
          )}
        </div>

        {isUnavailable ? (
          <span className="text-destructive text-xs font-medium">
            {CART_UX_COPY.UNAVAILABLE_EXCLUDED}
          </span>
        ) : (
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-end gap-0.5 text-xs">
              <span className="text-muted-foreground">قیمت واحد</span>
              <div className="flex items-baseline gap-1.5">
                {hasDiscount && (
                  <span className="text-muted-foreground tabular-nums line-through">
                    {toPersianNum(item.basePrice)}
                  </span>
                )}
                <span
                  className={cn(
                    "font-vazir-bold tabular-nums",
                    hasDiscount ? "text-primary" : "text-foreground",
                  )}
                >
                  {toPersianNum(effectivePrice)}
                </span>
                <span className="text-muted-foreground">تومان</span>
              </div>
            </div>

            <span aria-hidden="true" className="bg-border h-8 w-px" />

            <div className="flex flex-col items-end gap-0.5">
              <span className="text-muted-foreground text-xs">جمع کالا</span>
              <div className="flex items-baseline gap-1">
                <span className="font-vazir-bold text-foreground text-lg tabular-nums">
                  {toPersianNum(item.lineTotal)}
                </span>
                <span className="text-muted-foreground text-xs">تومان</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {isUnavailable ? (
        <CartInlineAlert variant="danger" className="mt-4">
          {CART_UX_COPY.CART_ITEM_UNAVAILABLE}
        </CartInlineAlert>
      ) : isStockClamped ? (
        <CartInlineAlert variant="warning" className="mt-4">
          {CART_UX_COPY.CART_ITEM_STOCK_CLAMPED}
        </CartInlineAlert>
      ) : null}
    </article>
  );
}
