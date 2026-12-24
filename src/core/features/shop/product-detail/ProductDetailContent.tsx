"use client";

import { ChevronLeft } from "lucide-react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

import { type ProductDetailResponse } from "@/core/contracts/product";
import { type EntityId } from "@/core/types/entities.types";

import { RelatedProductsSection } from "./RelatedProductsSection";
import {
  ProductAttributes,
  ProductColors,
  ProductDescription,
  ProductGallery,
  ProductMobileCarousel,
  ProductMobileStickyBar,
  ProductPrice,
  ProductPurchaseActions,
} from "./SubComponents";
import { useProductDetail } from "./useProductDetail";

/* -------------------------- Mock fallback ---------------------------- */
const DEMO_PRODUCT: ProductDetailResponse = {
  id: 0,
  title: "محصول نمونه",
  category: "عمومی",
  categoryLabel: "دسته‌بندی عمومی",
  stock: 12,
  description: "توضیحات پیش‌فرض محصول.",
  images: [],
  isAvailable: true,
  attributeList: [],
  variants: [
    {
      id: 1,
      stock: 12,
      basePrice: 1_280_000,
      discountedPrice: 896_000,
      attributes: {},
      color: { value: "", label: "", hex: "" },
    },
  ],
  colorList: [],
};

/* ---------------------------- Component ------------------------------ */
export type ProductDetailContentProps = {
  product?: ProductDetailResponse;
  onAddToCart?: (payload: {
    productId?: EntityId;
    variantId?: EntityId;
    quantity: number;
    attributes: Record<string, string>;
    color?: string;
  }) => void;
};

export function ProductDetailContent({
  product = DEMO_PRODUCT,
  onAddToCart,
}: ProductDetailContentProps = {}) {
  const { selection, pricing, quantity, media, cart, cta } = useProductDetail({
    product,
    onAddToCart,
  });

  return (
    <>
      <main className="shop-section-space w-full pt-4 pb-28 laptop:py-8">
        <div className="grid grid-cols-1 items-start gap-8 laptop:grid-cols-[55fr_45fr]">
          {/* Mobile Swipeable Image Carousel */}
          <ProductMobileCarousel
            images={media.images}
            productName={product.title}
            onOpenLightbox={media.openAt}
          />

          {/* Right Column (55% in RTL): Breadcrumb, Title, Colors & Attributes, Description */}
          <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              {product.categoryLabel && (
                <div className="text-muted-foreground hidden items-center gap-1 text-xs laptop:flex">
                  <span>{product.categoryLabel}</span>
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  <span className="text-foreground">{product.title}</span>
                </div>
              )}
              <h1 className="font-vazir-bold text-foreground text-2xl leading-tight text-balance laptop:text-4xl">
                {product.title}
              </h1>
            </div>

            <div className="space-y-5 pt-6">
              <ProductColors
                colors={selection.colors}
                selectedColor={selection.selectedColor}
                activeColor={selection.activeColor}
                onSelectColor={selection.setColor}
              />

              <ProductAttributes
                attributes={selection.attributes}
                selectedAttrs={selection.selectedAttrs}
                onSelectAttribute={selection.setAttribute}
              />
            </div>

            <hr className="border-border border-t" />

            <ProductDescription description={product.description} />
          </section>

          {/* Left Column (45% in RTL): Sticky Purchase Card (Desktop) */}
          <aside className="hidden w-full laptop:sticky laptop:top-6 laptop:block">
            <article className="bg-card border-border flex flex-col gap-6 rounded-2xl border p-6">
              <ProductGallery
                images={media.images}
                productName={product.title}
                lightboxIndex={media.index}
                onOpenLightbox={media.openAt}
              />

              <footer className="border-border flex flex-col gap-4 border-t pt-4">
                <ProductPrice
                  basePrice={pricing.basePrice}
                  finalPrice={pricing.finalPrice}
                  hasDiscount={pricing.hasDiscount}
                  discountPercent={pricing.discountPercent}
                />

                <ProductPurchaseActions
                  quantity={quantity.quantity}
                  stock={pricing.stock}
                  inStock={pricing.inStock}
                  canAddToCart={pricing.canAddToCart}
                  justAdded={cart.justAdded}
                  buttonLabel={cta.buttonLabel}
                  onIncrement={quantity.increment}
                  onDecrement={quantity.decrement}
                  onAddToCart={cart.addToCart}
                />
              </footer>
            </article>
          </aside>
        </div>
      </main>

      <ProductMobileStickyBar
        basePrice={pricing.basePrice}
        finalPrice={pricing.finalPrice}
        hasDiscount={pricing.hasDiscount}
        discountPercent={pricing.discountPercent}
        canAddToCart={pricing.canAddToCart}
        justAdded={cart.justAdded}
        buttonLabel={cta.buttonLabel}
        onAddToCart={cart.addToCart}
      />

      <RelatedProductsSection
        currentProductId={product.id}
        category={product.category}
      />

      <Lightbox
        open={media.isOpen}
        close={media.close}
        index={media.index >= 0 ? media.index : 0}
        slides={media.slides}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        on={{ view: media.onSlideChange }}
      />
    </>
  );
}
