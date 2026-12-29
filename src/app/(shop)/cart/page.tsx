"use client";

import { isNull } from "@sindresorhus/is";
import { AlertCircle, RefreshCw } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { Card, CardContent } from "@/core/components/ui/card";
import { Skeleton } from "@/core/components/ui/skeleton";
import { CART_UX_COPY } from "@/core/contracts/cart";
import { CartEmptyState } from "@/core/features/shop/cart/CartEmptyState";
import { CartItemList } from "@/core/features/shop/cart/CartItemList";
import { CartSummary } from "@/core/features/shop/cart/CartSummary";
import { useCartController } from "@/core/features/shop/shared/cart-sync";

function CartSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-4"
    >
      <p className="text-muted-foreground text-sm">{CART_UX_COPY.LOADING}</p>

      <div className="grid grid-cols-1 items-start gap-6 laptop:grid-cols-12 laptop:gap-6">
        <div className="flex flex-col gap-4 laptop:col-span-8">
          <Skeleton className="h-14 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>

        <div className="laptop:col-span-4">
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

function CartErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="border-destructive/30 mx-auto my-8 max-w-lg text-center shadow-xs tablet:my-12">
      <CardContent className="flex flex-col items-center justify-center p-8 tablet-sm:p-12">
        <div className="bg-destructive/10 text-destructive mb-5 flex size-16 items-center justify-center rounded-full">
          <AlertCircle className="size-8 stroke-[1.5]" aria-hidden="true" />
        </div>
        <h2 className="font-vazir-bold text-foreground mb-2 text-lg">
          خطا در دریافت اطلاعات سبد خرید
        </h2>
        <p className="text-muted-foreground mb-6 max-w-sm text-sm leading-relaxed">
          ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.
        </p>
        <Button type="button" size="lg" className="gap-2" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden="true" />
          <span>تلاش مجدد</span>
        </Button>
      </CardContent>
    </Card>
  );
}

export default function CartPage() {
  const {
    isSessionLoading,
    isSignedIn,
    isGuestHydrated,
    wasGuestExpired,
    snapshot,
    isLoading,
    isError,
    refetch,
    setItemQuantity,
    removeItem,
  } = useCartController({ includePreview: true });

  const isResolving =
    isSessionLoading ||
    (!isSignedIn && !isGuestHydrated) ||
    isLoading ||
    (isNull(snapshot) && !isError);

  return (
    <div className="container mx-auto max-w-7xl px-4 pb-10 tablet:px-6 tablet:pb-12 laptop:px-8">
      <h1 className="sr-only">سبد خرید</h1>

      {isResolving ? (
        <CartSkeleton />
      ) : isError ? (
        <CartErrorState onRetry={refetch} />
      ) : !snapshot || snapshot.items.length === 0 ? (
        <CartEmptyState wasGuestExpired={wasGuestExpired} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 laptop:grid-cols-12 laptop:gap-6">
          <div className="laptop:col-span-8">
            <CartItemList
              items={snapshot.items}
              totalQuantity={snapshot.summary.totalQuantity}
              onCommitQuantity={setItemQuantity}
              onRemoveItem={removeItem}
            />
          </div>

          <div className="laptop:sticky laptop:top-24 laptop:col-span-4">
            <CartSummary summary={snapshot.summary} />
          </div>
        </div>
      )}
    </div>
  );
}
