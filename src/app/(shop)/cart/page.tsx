"use client";

import { useEffect, useRef } from "react";

import { Skeleton } from "@/core/components/ui/skeleton";
import { CartEmptyState } from "@/core/features/shop/cart/CartEmptyState";
import { CartItemList } from "@/core/features/shop/cart/CartItemList";
import { CartSummary } from "@/core/features/shop/cart/CartSummary";
import { seedMockCart, useCart } from "@/core/states/cart";

function CartSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
      <div className="lg:col-span-4">
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function CartPage() {
  const { items, isHydrated } = useCart();
  const hasSeededRef = useRef(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV === "development" &&
      isHydrated &&
      items.length === 0 &&
      !hasSeededRef.current
    ) {
      hasSeededRef.current = true;
      seedMockCart();
    }
  }, [isHydrated, items.length]);
  return (
    <main className="container mx-auto max-w-7xl px-3 pb-8 sm:px-4 md:pb-12">
      {!isHydrated ? (
        <CartSkeleton />
      ) : items.length === 0 ? (
        <CartEmptyState />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <CartItemList />
          </div>
          <div className="lg:sticky lg:top-24 lg:col-span-4">
            <CartSummary />
          </div>
        </div>
      )}
    </main>
  );
}
