import { ProductCard } from "@/core/features/shop/components/card/ProductCard";
import {
  productsAsc,
  productsPopular,
} from "@/core/services/domains/products/products-cache";

import { ProductSliderWrapper } from "../shared/ProductSliderWrapper";
import { SectionSlider } from "../shared/Section";

async function fetchSliderProducts(
  loader: typeof productsAsc | typeof productsPopular,
) {
  try {
    const result = await loader();
    if (!result?.ok || !result.data || result.data.length === 0) {
      return null;
    }
    return result.data;
  } catch {
    return null;
  }
}

export async function EconomicalSlider() {
  const products = await fetchSliderProducts(productsAsc);
  if (!products) {
    return <div className="hidden" aria-hidden="true" />;
  }

  return (
    <SectionSlider tone="secondary">
      <ProductSliderWrapper title={"پیشنهادهای خوش‌قیمت"}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ProductSliderWrapper>
    </SectionSlider>
  );
}

export async function PopularSlider() {
  const products = await fetchSliderProducts(productsPopular);
  if (!products) {
    return <div className="hidden" aria-hidden="true" />;
  }

  return (
    <SectionSlider tone="card">
      <ProductSliderWrapper title={"محبوب‌های این روزها"}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ProductSliderWrapper>
    </SectionSlider>
  );
}
