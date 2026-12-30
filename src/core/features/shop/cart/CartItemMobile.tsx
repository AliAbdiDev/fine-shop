"use client";

import { type Route } from "next";

import Link from "next/link";

import { cn } from "cn";
import { Package, Trash2 } from "lucide-react";

import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { ROUTES } from "@/core/constants/misc";
import { CART_UX_COPY } from "@/core/contracts/cart";
import { toPersianNum } from "@/core/utils/helpers";

import {
  CartColorSwatch,
  CartDiscountBadge,
  CartUnavailableBadge,
} from "./CartColorSwatch";
import { CartInlineAlert } from "./CartInlineAlert";
import { type CartItemViewProps } from "./CartItemDesktop";
import { CartQuantityStepper } from "./CartQuantityStepper";

export function CartItemMobile({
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

  return (
    <article
      className={cn(
        "bg-card rounded-2xl border p-4 shadow-xs tablet:hidden",
        isUnavailable ? "border-destructive/30" : "border-border",
      )}
    >
      <div className="flex items-start gap-3">
        <Link
          href={productHref}
          className={cn(
            "bg-muted border-border relative size-20 shrink-0 overflow-hidden rounded-xl border",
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
              <Package className="size-7 stroke-[1.5]" aria-hidden="true" />
            </div>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={productHref}
              className={cn(
                "font-vazir-bold line-clamp-2 text-sm leading-snug transition-colors",
                isUnavailable
                  ? "text-muted-foreground"
                  : "text-foreground hover:text-primary",
              )}
            >
              {item.title}
            </Link>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRemove}
              loading={isRemoving}
              aria-label={`حذف ${item.title} از سبد خرید`}
              className={cn(
                "-mt-1 -ml-1 size-8 shrink-0 rounded-lg",
                isUnavailable
                  ? "bg-destructive/10 text-destructive hover:bg-destructive/20"
                  : "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
              )}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>

          {isUnavailable ? (
            <CartUnavailableBadge className="w-fit" />
          ) : hasDiscount ? (
            <CartDiscountBadge percent={discountPercent} className="w-fit" />
          ) : null}

          {hasMeta && (
            <div className="flex flex-wrap items-center gap-1.5">
              {item.color && (
                <CartColorSwatch color={item.color} className="px-2.5 py-0.5" />
              )}

              {attributeEntries.map(([key, value]) => (
                <Badge
                  key={key}
                  variant="secondary"
                  className="max-w-full rounded-full px-2 py-0.5 text-xs font-normal"
                >
                  <span className="text-muted-foreground">{key}:</span>
                  <span className="truncate">{value}</span>
                </Badge>
              ))}
            </div>
          )}

          {!isUnavailable && (
            <div className="flex flex-wrap items-baseline gap-1.5 text-xs">
              <span className="text-muted-foreground">قیمت واحد:</span>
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
          )}
        </div>
      </div>

      <div className="border-border mt-3 flex items-center justify-between gap-3 border-t pt-3">
        <CartQuantityStepper
          quantity={displayQuantity}
          maxStock={item.stock}
          disabled={isUnavailable || isRemoving}
          isUnavailable={isUnavailable}
          itemTitle={item.title}
          onIncrement={onIncrement}
          onDecrement={onDecrement}
        />

        {isUnavailable ? (
          <span className="text-destructive text-left text-xs font-medium">
            {CART_UX_COPY.UNAVAILABLE_EXCLUDED}
          </span>
        ) : (
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-muted-foreground text-xs">مبلغ کل</span>
            <div className="flex items-baseline gap-1">
              <span className="font-vazir-bold text-foreground text-lg tabular-nums">
                {toPersianNum(item.lineTotal)}
              </span>
              <span className="text-muted-foreground text-xs">تومان</span>
            </div>
          </div>
        )}
      </div>

      {isUnavailable ? (
        <CartInlineAlert variant="danger" className="mt-3">
          {CART_UX_COPY.CART_ITEM_UNAVAILABLE}
        </CartInlineAlert>
      ) : isStockClamped ? (
        <CartInlineAlert variant="warning" className="mt-3">
          {CART_UX_COPY.CART_ITEM_STOCK_CLAMPED}
        </CartInlineAlert>
      ) : null}
    </article>
  );
}
