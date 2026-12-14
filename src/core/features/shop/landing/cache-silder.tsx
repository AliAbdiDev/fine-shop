import { ProductCard } from "@/core/features/shop/shared/card/ProductCard";
import {
  productsAsc,
  productsPopular,
} from "@/core/services/domains/products/products-cache";

import { ProductSliderWrapper } from "../shared/ProductSliderWrapper";
import { SectionSlider } from "../shared/Section";

export async function EconomicalSlider() {
  const products = await productsAsc();
  if (!products?.ok) {
    return <div className="hidden" aria-hidden="true" />;
  }

  return (
    <SectionSlider tone="secondary">
      <ProductSliderWrapper title={"پیشنهادهای خوش‌قیمت"}>
        {products.data.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ProductSliderWrapper>
    </SectionSlider>
  );
}

export async function PopularSlider() {
  const products = await productsPopular();
  if (!products?.ok) {
    return <div className="hidden" aria-hidden="true" />;
  }

  return (
    <SectionSlider tone="card">
      <ProductSliderWrapper title={"محبوب‌های این روزها"}>
        {products.data.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ProductSliderWrapper>
    </SectionSlider>
  );
}
