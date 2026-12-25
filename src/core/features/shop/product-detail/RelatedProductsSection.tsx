"use client";

import { type Route } from "next";

import { ChevronLeft } from "lucide-react";

import { ButtonLink } from "@/core/components/ui/button";
import { ROUTES } from "@/core/constants/misc";
import { useProducts } from "@/core/services/domains/products/products-queries";
import { type EntityId } from "@/core/types/entities.types";

import { ProductCard, ProductCardSkeletons } from "../shared/card/ProductCard";

export type RelatedProductsSectionProps = {
  currentProductId?: EntityId;
  category?: string;
};

export function RelatedProductsSection({
  currentProductId,
  category,
}: RelatedProductsSectionProps) {
  const { data, isPending } = useProducts({
    pageSize: 5,
    ...(category ? { category } : {}),
  });

  const products = (data?.data.results ?? [])
    .filter((p) => p.id !== currentProductId)
    .slice(0, 4);

  if (!isPending && products.length === 0) return null;

  return (
    <section className="border-border mx-auto max-w-7xl border-t px-6 py-16">
      <div className="mb-8 flex items-center justify-between">
        <h2 className="font-vazir-bold text-xl">محصولات پیشنهادی</h2>
        <ButtonLink
          href={ROUTES.SHOP as Route}
          variant="link"
          size="sm"
          className="text-muted-foreground gap-1"
        >
          مشاهده همه
          <ChevronLeft className="h-4 w-4" />
        </ButtonLink>
      </div>

      <div className="tablet-sm:grid-cols-2 tablet:grid-cols-3 laptop:grid-cols-4 grid grid-cols-1 gap-4">
        {isPending ? (
          <ProductCardSkeletons number={4} />
        ) : (
          products.map((item) => <ProductCard product={item} key={item.id} />)
        )}
      </div>
    </section>
  );
}
