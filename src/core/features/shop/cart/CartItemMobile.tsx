"use client";

import Image from "next/image";
import Link from "next/link";

import { Minus, Package, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { Card, CardContent, CardFooter } from "@/core/components/ui/card";
import { Separator } from "@/core/components/ui/separator";
import { type CartItem } from "@/core/states/cart";
import { toPersianNum } from "@/core/utils/helpers";

export interface CartItemViewProps {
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

export function CartItemMobile({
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
    <Card
      size="sm"
      className="ring-foreground/10 gap-0 overflow-hidden rounded-2xl shadow-xs tablet:hidden"
    >
      <CardContent className="flex items-start gap-3 pt-3.5 pb-3">
        <Link
          href="/shop"
          className="bg-muted relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border"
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
              <Package className="h-7 w-7 stroke-[1.5]" />
            </div>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <Link
              href="/shop"
              className="font-heading font-vazir-bold line-clamp-2 text-sm leading-snug"
            >
              {item.name}
            </Link>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive -mt-1 -ml-1 h-8 w-8 shrink-0"
              onClick={onRemove}
              aria-label="حذف از سبد خرید"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          {item.attributes && Object.keys(item.attributes).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(item.attributes).map(([key, value]) => (
                <Badge
                  key={key}
                  variant="secondary"
                  className="px-2 py-0.5 text-[10px] font-normal"
                >
                  <span className="text-muted-foreground ml-1">{key}:</span>
                  <span>{value}</span>
                </Badge>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs">
            <span className="text-muted-foreground">قیمت واحد:</span>
            <span className="font-vazir-bold">
              {toPersianNum(effectivePrice)}
            </span>
            <span className="text-muted-foreground text-[10px]">تومان</span>
            {hasDiscount && (
              <Badge
                variant="destructive"
                className="mr-auto rounded-full px-1.5 py-0 text-[10px]"
              >
                {toPersianNum(discountPercent)}٪ تخفیف
              </Badge>
            )}
          </div>
        </div>
      </CardContent>

      <Separator />

      <CardFooter className="bg-muted/30 flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="flex flex-col gap-1">
          <div className="bg-background ring-foreground/10 flex items-center rounded-lg p-0.5 ring-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-md"
              onClick={onIncrement}
              disabled={isMaxQuantity}
              aria-label="افزایش تعداد"
            >
              <Plus className="h-4 w-4" />
            </Button>

            <span className="font-vazir-bold min-w-8 text-center text-sm tabular-nums">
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
              <Minus className="h-4 w-4" />
            </Button>
          </div>

          {isMaxQuantity && Number.isFinite(maxStock) && (
            <span className="text-destructive text-[10px]">
              حداکثر موجودی: {toPersianNum(maxStock)}
            </span>
          )}
        </div>

        <div className="flex flex-col items-end">
          <span className="text-muted-foreground text-[10px]">مبلغ کل</span>
          {hasDiscount && (
            <span className="text-muted-foreground text-[10px] tabular-nums line-through">
              {toPersianNum(item.basePrice * item.quantity)}
            </span>
          )}
          <div className="flex items-baseline gap-1">
            <span className="font-vazir-bold text-primary text-base tabular-nums">
              {toPersianNum(rowTotal)}
            </span>
            <span className="text-muted-foreground text-[10px]">تومان</span>
          </div>
        </div>
      </CardFooter>
    </Card>
  );
}
