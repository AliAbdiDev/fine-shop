"use client";

import { cn } from "cn";

import { CART_UX_COPY } from "@/core/contracts/cart";
import { type ProductColorResponse } from "@/core/contracts/product/types";
import { toPersianNum } from "@/core/utils/helpers";

export interface CartColorSwatchProps {
  color: ProductColorResponse;
  className?: string;
}

export function CartColorSwatch({ color, className }: CartColorSwatchProps) {
  return (
    <span
      className={cn(
        "border-border bg-card text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="border-border size-3.5 shrink-0 rounded-full border"
        style={{ backgroundColor: color.hex }}
      />
      <span className="truncate">{color.label}</span>
    </span>
  );
}

export interface CartDiscountBadgeProps {
  percent: number;
  showLabel?: boolean;
  className?: string;
}

export function CartDiscountBadge({
  percent,
  showLabel = true,
  className,
}: CartDiscountBadgeProps) {
  return (
    <span
      className={cn(
        "bg-accent text-accent-foreground inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      {toPersianNum(percent)}٪{showLabel ? " تخفیف" : ""}
    </span>
  );
}

export interface CartUnavailableBadgeProps {
  className?: string;
}

export function CartUnavailableBadge({ className }: CartUnavailableBadgeProps) {
  return (
    <span
      className={cn(
        "border-destructive/25 bg-destructive/10 text-destructive inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      {CART_UX_COPY.UNAVAILABLE_BADGE}
    </span>
  );
}
