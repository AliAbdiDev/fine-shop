"use client";

import { type Route } from "next";

import Link from "next/link";

import { ArrowLeft } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { Separator } from "@/core/components/ui/separator";
import { ROUTES } from "@/core/constants/misc";
import {
  CART_UX_COPY,
  type CartSummaryResponse,
} from "@/core/contracts/cart";
import { toPersianNum } from "@/core/utils/helpers";

import { CartInlineAlert } from "./CartInlineAlert";

export interface CartSummaryProps {
  summary: CartSummaryResponse;
}

export function CartSummary({ summary }: CartSummaryProps) {
  const isCheckoutBlocked = summary.hasUnavailableItems || !summary.canCheckout;

  return (
    <Card className="border-border bg-card flex h-fit flex-col gap-5 rounded-2xl border p-6 shadow-xs">
      <CardHeader className="p-0">
        <CardTitle className="font-vazir-bold text-foreground text-base">
          خلاصه سفارش
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 p-0">
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">تعداد اقلام</dt>
            <dd className="font-vazir-bold text-foreground tabular-nums">
              {toPersianNum(summary.totalQuantity)} عدد
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">قیمت کالاها</dt>
            <dd className="flex items-baseline gap-1">
              <span className="font-vazir-bold text-foreground tabular-nums">
                {toPersianNum(summary.subtotalPrice)}
              </span>
              <span className="text-muted-foreground text-xs">تومان</span>
            </dd>
          </div>

          {summary.totalDiscount > 0 && (
            <div className="text-tertiary flex items-center justify-between gap-3">
              <dt>سود شما از خرید</dt>
              <dd className="flex items-baseline gap-1">
                <span className="font-vazir-bold tabular-nums">
                  {toPersianNum(summary.totalDiscount)}
                </span>
                <span className="text-xs">تومان</span>
              </dd>
            </div>
          )}
        </dl>

        <Separator />

        <div className="flex items-center justify-between gap-3">
          <span className="font-vazir-bold text-foreground text-sm">
            مبلغ قابل پرداخت
          </span>
          <div className="flex items-baseline gap-1">
            <span className="font-vazir-bold text-foreground text-xl tabular-nums">
              {toPersianNum(summary.payableTotal)}
            </span>
            <span className="text-muted-foreground text-xs">تومان</span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="grid grid-cols-1 gap-3 border-t-0 bg-transparent p-0 tablet:grid-cols-2 laptop:grid-cols-1">
        <Button
          type="button"
          size="lg"
          disabled={isCheckoutBlocked}
          className="font-vazir-bold w-full gap-2 text-sm"
        >
          <span>ادامه فرایند خرید</span>
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Button>

        {isCheckoutBlocked && (
          <CartInlineAlert
            variant="danger"
            className="tablet:order-3 tablet:col-span-2 laptop:order-none laptop:col-span-1"
          >
            {CART_UX_COPY.CHECKOUT_BLOCKED_UNAVAILABLE}
          </CartInlineAlert>
        )}

        <Button
          variant="outline"
          size="lg"
          className="w-full text-sm"
          render={<Link href={ROUTES.SHOP as Route} />}
          nativeButton={false}
        >
          <span>افزودن کالاهای بیشتر</span>
        </Button>
      </CardFooter>
    </Card>
  );
}
