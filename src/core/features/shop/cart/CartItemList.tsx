"use client";

import Link from "next/link";

import { ShoppingBag, Trash2 } from "lucide-react";

import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { type CartItem, useCart } from "@/core/states/cart";
import { toPersianNum } from "@/core/utils/helpers";

import { CartItemDesktop } from "./CartItemDesktop";
import { CartItemMobile } from "./CartItemMobile";

interface CartItemRowProps {
  item: CartItem;
}

function CartItemRow({ item }: CartItemRowProps) {
  const { updateQuantity, removeItem } = useCart();

  const effectivePrice = item.discountedPrice ?? item.basePrice;
  const hasDiscount =
    item.discountedPrice != null && item.discountedPrice < item.basePrice;
  const discountPercent = hasDiscount
    ? Math.round(
        ((item.basePrice - item.discountedPrice!) / item.basePrice) * 100,
      )
    : 0;
  const rowTotal = effectivePrice * item.quantity;

  const maxStock = (item as CartItem & { stock?: number }).stock ?? Infinity;
  const isMinQuantity = item.quantity <= 1;
  const isMaxQuantity = item.quantity >= maxStock;

  const sharedProps = {
    item,
    effectivePrice,
    hasDiscount,
    discountPercent,
    rowTotal,
    maxStock,
    isMinQuantity,
    isMaxQuantity,
    onIncrement: () => {
      if (!isMaxQuantity) updateQuantity(item.id, item.quantity + 1);
    },
    onDecrement: () => {
      if (!isMinQuantity) updateQuantity(item.id, item.quantity - 1);
    },
    onRemove: () => removeItem(item.id),
  };

  return (
    <li className="shrink-0">
      <CartItemMobile {...sharedProps} />
      <CartItemDesktop {...sharedProps} />
    </li>
  );
}

export function CartItemList() {
  const { items, clearCart, totalItems } = useCart();

  if (items.length === 0) {
    return (
      <Card className="ring-foreground/10 rounded-2xl p-8 text-center tablet-sm:p-12">
        <CardContent className="flex flex-col items-center justify-center gap-4 p-0">
          <div className="bg-muted flex h-20 w-20 items-center justify-center rounded-full">
            <ShoppingBag className="text-muted-foreground h-10 w-10 stroke-[1.5]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading font-vazir-bold text-lg tablet-sm:text-xl">
              سبد خرید شما خالی است
            </h2>
            <p className="text-muted-foreground text-sm">
              می‌توانید برای مشاهده محصولات بیشتر به فروشگاه بروید.
            </p>
          </div>
          <Button className="mt-2">
            <Link href="/shop">بازگشت به فروشگاه</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <section className="flex flex-col gap-4 tablet-sm:gap-5" aria-label="سبد خرید">
      <Card className="ring-foreground/10 rounded-2xl py-0 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between px-4 py-3.5 tablet-sm:px-6">
          <div className="flex items-center gap-2">
            <CardTitle className="font-heading font-vazir-bold text-base tablet-sm:text-lg">
              اقلام سبد خرید
            </CardTitle>
            <Badge variant="secondary" className="px-2 text-xs">
              {toPersianNum(totalItems)} کالا
            </Badge>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearCart}
            className="text-muted-foreground hover:text-destructive h-8 gap-1.5 px-2 text-xs"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>حذف همه</span>
          </Button>
        </CardHeader>
      </Card>

      {/* هر li یک قلم مستقل است و gap-4 / gap-5 بین کارت‌ها فاصله قطعی می‌گذارد */}
      <ul className="flex flex-col gap-4 tablet-sm:gap-5">
        {items.map((item) => (
          <CartItemRow key={item.id} item={item} />
        ))}
      </ul>
    </section>
  );
}
