"use client";

import { type Route } from "next";

import Link from "next/link";

import { ArrowLeft, ShoppingBag } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { Card, CardContent } from "@/core/components/ui/card";
import { ROUTES } from "@/core/constants/misc";
import { CART_UX_COPY } from "@/core/contracts/cart";

import { CartInlineAlert } from "./CartInlineAlert";

export interface CartEmptyStateProps {
  wasGuestExpired?: boolean;
}

export function CartEmptyState({
  wasGuestExpired = false,
}: CartEmptyStateProps) {
  return (
    <div className="mx-auto my-8 flex max-w-lg flex-col gap-4 tablet:my-12">
      {wasGuestExpired && (
        <CartInlineAlert variant="warning">
          {CART_UX_COPY.GUEST_EXPIRED}
        </CartInlineAlert>
      )}

      <Card className="border-border border-dashed text-center shadow-xs">
        <CardContent className="flex flex-col items-center justify-center p-8 tablet-sm:p-12">
          <div className="bg-muted text-muted-foreground mb-6 flex size-20 items-center justify-center rounded-full">
            <ShoppingBag className="size-10 stroke-[1.5]" aria-hidden="true" />
          </div>
          <h2 className="font-vazir-bold mb-2 text-xl text-foreground">
            {CART_UX_COPY.EMPTY}
          </h2>
          <p className="text-muted-foreground mb-8 max-w-sm text-sm leading-relaxed">
            می‌توانید برای مشاهده محصولات به فروشگاه بازگردید و کالاهای دلخواه
            خود را انتخاب کنید.
          </p>
          <Button
            size="lg"
            className="gap-2"
            render={<Link href={ROUTES.SHOP as Route} />}
            nativeButton={false}
          >
            <span>{CART_UX_COPY.EMPTY_CTA}</span>
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
