"use client";

import { Badge } from "@/core/components/ui/badge";
import { safeCalculateDiscountPercent } from "@/core/utils/calculate";
import { toPersianNum } from "@/core/utils/helpers";

type VariantDiscountBadgeProps = {
  basePrice: unknown;
  discountedPrice: unknown;
};

/**
 * Displays calculated discount percentage when discountedPrice is valid and lower than basePrice.
 */
export function VariantDiscountBadge({
  basePrice,
  discountedPrice,
}: VariantDiscountBadgeProps) {
  const base = Number(basePrice);
  const discounted = Number(discountedPrice);

  if (
    !Number.isFinite(base) ||
    !Number.isFinite(discounted) ||
    base <= 0 ||
    discounted <= 0 ||
    discounted >= base
  ) {
    return null;
  }

  const res = safeCalculateDiscountPercent(base, discounted);
  if (!res.success || res.data <= 0) return null;

  return <Badge variant="secondary">٪{toPersianNum(res.data)} تخفیف</Badge>;
}
