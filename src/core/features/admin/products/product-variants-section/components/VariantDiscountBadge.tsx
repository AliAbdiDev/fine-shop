"use client";

import { isInteger } from "@sindresorhus/is";

import { Badge } from "@/core/components/ui/badge";
import { safeCalculateDiscount } from "@/core/utils/calculate";
import { toPersianNum } from "@/core/utils/helpers";

type VariantDiscountBadgeProps = {
  basePrice: unknown;
  discountPercent: unknown;
};

/**
 * Displays calculated final price when discountPercent is an integer between 1 and 100 and lowers basePrice.
 */
export function VariantDiscountBadge({
  basePrice,
  discountPercent,
}: VariantDiscountBadgeProps) {
  const base = Number(basePrice);
  const percent = Number(discountPercent);

  if (
    !Number.isFinite(base) ||
    !Number.isFinite(percent) ||
    !isInteger(percent) ||
    base <= 0 ||
    percent < 1 ||
    percent > 100
  ) {
    return null;
  }

  const res = safeCalculateDiscount(base, percent);
  if (
    !res.success ||
    res.data.finalPrice < 0 ||
    res.data.finalPrice >= base
  ) {
    return null;
  }

  return (
    <Badge
      variant="secondary"
      className="h-auto max-w-full text-center leading-snug whitespace-normal"
    >
      نهایی: {toPersianNum(res.data.finalPrice, true)} تومان
    </Badge>
  );
}
