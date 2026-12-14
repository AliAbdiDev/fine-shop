"use client";

import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

import {
  type EntityId,
  type ProductListItem,
} from "@/core/types/entities.types";

import { RelatedProductsSection } from "./RelatedProductsSection";
import {
  ProductAttributes,
  ProductGallery,
  ProductPrice,
  ProductPurchaseActions,
} from "./SubComponents";
import { useProductDetail } from "./useProductDetail";

/* -------------------------- Mock fallback ---------------------------- */
const DEMO_PRODUCT: ProductListItem = {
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
    },
  ],
  basePrice: 0,
  colorList: [],
  discountedPrice: 0,
};

/* ---------------------------- Component ------------------------------ */
export type ProductDetailContentProps = {
  product?: ProductListItem;
  onAddToCart?: (payload: {
    productId?: EntityId;
    variantId?: EntityId;
    quantity: number;
    attributes: Record<string, string>;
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
      <main className="shop-section-space flex w-full flex-col items-start justify-between gap-12 py-3 lg:flex-row">
        <section className="w-full lg:w-5/12">
          <div className="space-y-3">
            <h1 className="font-vazir-bold text-2xl">{product.title}</h1>
            <p className="text-muted-foreground text-base leading-relaxed">
              {product.description}
            </p>
          </div>

          <ProductPrice
            basePrice={pricing.basePrice}
            finalPrice={pricing.finalPrice}
            hasDiscount={pricing.hasDiscount}
            discountPercent={pricing.discountPercent}
          />

          <ProductAttributes
            attributes={selection.attributes}
            selectedAttrs={selection.selectedAttrs}
            onSelectAttribute={selection.setAttribute}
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
        </section>

        <ProductGallery
          images={media.images}
          productName={product.title}
          lightboxIndex={media.index}
          onOpenLightbox={media.openAt}
        />
      </main>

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
