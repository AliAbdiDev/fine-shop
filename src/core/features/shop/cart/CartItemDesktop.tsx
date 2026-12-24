"use client";

import Image from "next/image";
import Link from "next/link";

import { Minus, Package, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { Card, CardContent } from "@/core/components/ui/card";
import { type CartItem } from "@/core/states/cart";
import { toPersianNum } from "@/core/utils/helpers";

interface CartItemViewProps {
  item: CartItem;
  effectivePrice: number;
  hasDiscount: boolean;
  discountPercent: number;
  rowTotal: number;
  maxStock: number;
  isMinQuantity: boolean;
  isMaxQuantity: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
}

export function CartItemDesktop({
  item,
  effectivePrice,
  hasDiscount,
  discountPercent,
  rowTotal,
  maxStock,
  isMinQuantity,
  isMaxQuantity,
  onIncrement,
  onDecrement,
  onRemove,
}: CartItemViewProps) {
  return (
    <Card className="ring-foreground/10 hidden overflow-hidden rounded-2xl py-0 shadow-xs tablet:block">
      <CardContent className="grid min-w-0 grid-cols-12 items-center gap-3 px-4 py-4 laptop:gap-4 laptop:px-5 laptop:py-5">
        {/* ستون محصول */}
        <div className="col-span-12 flex min-w-0 items-center gap-3 laptop:col-span-5 laptop:gap-4">
          <Link
            href="/shop"
            className="bg-muted relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border transition-opacity hover:opacity-90 laptop:h-20 laptop:w-20"
          >
            {item.image ? (
              <Image
                src={item.image}
                alt={item.name}
                fill
                className="object-cover"
                sizes="80px"
                unoptimized
              />
            ) : (
              <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                <Package className="h-7 w-7 stroke-[1.5] laptop:h-8 laptop:w-8" />
              </div>
            )}
          </Link>

          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Link
              href="/shop"
              className="hover:text-primary font-heading font-vazir-bold line-clamp-2 min-w-0 text-sm wrap-break-word transition-colors"
            >
              {item.name}
            </Link>

            {item.attributes && Object.keys(item.attributes).length > 0 && (
              <div className="flex min-w-0 flex-wrap gap-1.5">
                {Object.entries(item.attributes).map(([key, value]) => (
                  <Badge
                    key={key}
                    variant="secondary"
                    className="max-w-full truncate px-2 py-0.5 text-[11px]"
                  >
                    <span className="text-muted-foreground ml-1">{key}:</span>
                    <span className="truncate">{value}</span>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ستون قیمت واحد */}
        <div className="col-span-4 flex min-w-0 flex-col items-center justify-center gap-1 laptop:col-span-2">
          <div className="flex max-w-full flex-wrap items-baseline justify-center gap-1">
            <span className="font-vazir-bold text-xs tabular-nums laptop:text-sm">
              {toPersianNum(effectivePrice)}
            </span>
            <span className="text-muted-foreground text-[11px]">تومان</span>
          </div>
          {hasDiscount && (
            <div className="flex flex-wrap items-center justify-center gap-1">
              <span className="text-muted-foreground text-[11px] tabular-nums line-through">
                {toPersianNum(item.basePrice)}
              </span>
              <Badge
                variant="destructive"
                className="rounded-full px-1.5 py-0 text-[10px]"
              >
                {toPersianNum(discountPercent)}٪
              </Badge>
            </div>
          )}
        </div>

        {/* ستون کنترل تعداد */}
        <div className="col-span-4 flex min-w-0 flex-col items-center justify-center gap-1 laptop:col-span-2">
          <div className="bg-muted/40 ring-foreground/10 flex shrink-0 items-center rounded-lg p-0.5 ring-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-md"
              onClick={onIncrement}
              disabled={isMaxQuantity}
              aria-label="افزایش تعداد"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>

            <span className="font-vazir-bold min-w-7 text-center text-sm tabular-nums">
              {toPersianNum(item.quantity)}
            </span>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-md"
              onClick={onDecrement}
              disabled={isMinQuantity}
              aria-label="کاهش تعداد"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
          </div>
          {isMaxQuantity && Number.isFinite(maxStock) && (
            <span className="text-destructive text-center text-[10px]">
              حداکثر موجودی ({toPersianNum(maxStock)})
            </span>
          )}
        </div>

        {/* ستون جمع کل و دکمه حذف */}
        <div className="col-span-4 flex min-w-0 items-center justify-end gap-2 laptop:col-span-3 laptop:gap-3">
          <div className="flex min-w-0 flex-col items-end">
            <div className="flex max-w-full flex-wrap items-baseline justify-end gap-1">
              <span className="font-vazir-bold text-sm tabular-nums laptop:text-base">
                {toPersianNum(rowTotal)}
              </span>
              <span className="text-muted-foreground text-[11px] laptop:text-xs">
                تومان
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-9 w-9 shrink-0 rounded-lg"
            onClick={onRemove}
            aria-label="حذف از سبد خرید"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
