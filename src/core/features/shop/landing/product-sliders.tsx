"use client";

import { ProductCard } from "@/core/features/shop/shared/card/ProductCard";
import { SliderSkeleton } from "@/core/features/shop/shared/skeletons/slider-skeleton";
import { useProducts } from "@/core/services/domains/products/products-queries";
import { type ProductSort } from "@/core/services/domains/products/products-types";

import { ProductSliderWrapper } from "../shared/ProductSliderWrapper";
import { SectionSlider } from "../shared/Section";

function ProductSliderSection({
  sort,
  title,
  tone,
}: {
  sort: ProductSort;
  title: string;
  tone: "secondary" | "card";
}) {
  const { data, isPending, isError } = useProducts(
    { sort, pageSize: 6 },
    { staleTime: Infinity },
  );

  if (isPending) {
    return (
      <SectionSlider tone={tone}>
        <SliderSkeleton />
      </SectionSlider>
    );
  }

  const products = data?.data.results ?? [];

  if (isError || !products.length) {
    return <div className="hidden" aria-hidden="true" />;
  }

  return (
    <SectionSlider tone={tone}>
      <ProductSliderWrapper title={title}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ProductSliderWrapper>
    </SectionSlider>
  );
}

export function EconomicalSlider() {
  return (
    <ProductSliderSection
      sort="price_asc"
      title={"پیشنهادهای خوش‌قیمت"}
      tone="secondary"
    />
  );
}

export function PopularSlider() {
  return (
    <ProductSliderSection
      sort="popular"
      title={"محبوب‌های این روزها"}
      tone="card"
    />
  );
}
