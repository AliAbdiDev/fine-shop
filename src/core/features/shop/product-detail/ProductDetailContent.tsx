"use client";

import {
  Check,
  ImageIcon,
  Minus,
  Plus,
  ShoppingCart,
  ZoomIn,
} from "lucide-react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/core/components/ui/radio-group";
import { type EntityId, type ProductDetail } from "@/core/types/entities.types";
import { cn, toPersianNum } from "@/core/utils/helpers";

import { RelatedProductsSection } from "./RelatedProductsSection";
import { type ProcessedAttribute, useProductDetail } from "./useProductDetail";

/* -------------------------- Mock fallback ---------------------------- */
const DEMO_PRODUCT: ProductDetail = {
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
};

/* --------------------- Presentation-only helpers --------------------- */
const COLOR_MAP: Record<string, string> = {
  مشکی: "#000000",
  سفید: "#ffffff",
  خاکستری: "#6b7280",
  زیتونی: "#556b2f",
  قرمز: "#ef4444",
  آبی: "#3b82f6",
  سبز: "#22c55e",
  زرد: "#eab308",
};

const formatPrice = (n: number) => `${toPersianNum(n)} تومان`;

/* ---------------------------- Component ------------------------------ */
export type ProductDetailContentProps = {
  product?: ProductDetail;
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
  const {
    selectedAttrs,
    quantity,
    justAdded,
    lightboxIndex,
    isLightboxOpen,
    allImages,
    slides,
    attributes,
    basePrice,
    stock,
    hasDiscount,
    discountPercent,
    finalPrice,
    inStock,
    canAddToCart,
    buttonLabel,
    setAttribute,
    incrementQuantity,
    decrementQuantity,
    handleAddToCart,
    openLightbox,
    closeLightbox,
    handleSlideChange,
  } = useProductDetail({ product, onAddToCart });

  return (
    <>
      {/* ---------------- Main ---------------- */}
      <main className="shop-section-space flex w-full flex-col items-start justify-between gap-12 py-3 lg:flex-row">
        <ProductGallery
          images={allImages}
          productName={product.title}
          lightboxIndex={lightboxIndex}
          onOpenLightbox={openLightbox}
        />

        {/* ---------- Info ---------- */}
        <section className="w-full lg:w-5/12">
          {/* Title */}
          <div className="space-y-3">
            <h1 className="font-vazir-bold text-2xl">{product.title}</h1>
            <p className="text-muted-foreground text-base leading-relaxed">
              {product.description}
            </p>
          </div>

          <ProductPrice
            basePrice={basePrice}
            finalPrice={finalPrice}
            hasDiscount={hasDiscount}
            discountPercent={discountPercent}
          />

          <ProductAttributes
            attributes={attributes}
            selectedAttrs={selectedAttrs}
            onSelectAttribute={setAttribute}
          />

          <ProductPurchaseActions
            quantity={quantity}
            stock={stock}
            inStock={inStock}
            canAddToCart={canAddToCart}
            justAdded={justAdded}
            buttonLabel={buttonLabel}
            onIncrement={incrementQuantity}
            onDecrement={decrementQuantity}
            onAddToCart={handleAddToCart}
          />
        </section>
      </main>

      {/* ---------------- Related Products ---------------- */}
      <RelatedProductsSection
        currentProductId={product.id}
        category={product.category}
      />

      {/* ---------------- Lightbox ---------------- */}
      <Lightbox
        open={isLightboxOpen}
        close={closeLightbox}
        index={lightboxIndex >= 0 ? lightboxIndex : 0}
        slides={slides}
        plugins={[Zoom]}
        zoom={{ maxZoomPixelRatio: 4 }}
        on={{ view: handleSlideChange }}
      />
    </>
  );
}

/* --------------------------- Sub-components -------------------------- */

type ProductGalleryProps = {
  images: string[];
  productName: string;
  lightboxIndex: number;
  onOpenLightbox: (index: number) => void;
};

function ProductGallery({
  images,
  productName,
  lightboxIndex,
  onOpenLightbox,
}: ProductGalleryProps) {
  return (
    <section className="w-full lg:w-7/12">
      {images.length > 0 ? (
        <button
          onClick={() => onOpenLightbox(0)}
          className="group border-border bg-muted focus-visible:ring-ring relative block aspect-square max-h-110 w-full cursor-zoom-in overflow-hidden rounded-xl border focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          aria-label="بزرگ‌نمایی تصویر محصول"
        >
          <img
            src={images[0]}
            alt={productName}
            loading="eager"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <span className="bg-background/90 text-muted-foreground absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md px-2 py-1 text-xs opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
            <ZoomIn className="h-3.5 w-3.5" />
            بزرگ‌نمایی
          </span>
        </button>
      ) : (
        <div className="border-border bg-muted flex aspect-square max-h-100 w-full items-center justify-center rounded-xl border">
          <ImageIcon className="text-muted-foreground size-20 opacity-40" />
        </div>
      )}

      {images.length > 1 && (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={`${src}-${i}`}
              onClick={() => onOpenLightbox(i)}
              className={cn(
                "bg-muted relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border ring-2 ring-offset-2 transition",
                lightboxIndex === i
                  ? "border-primary ring-primary"
                  : "border-border hover:ring-border ring-transparent",
              )}
              aria-label={`تصویر ${i + 1}`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

type ProductPriceProps = {
  basePrice: number | null;
  finalPrice: number | null;
  hasDiscount: boolean;
  discountPercent: number;
};

function ProductPrice({
  basePrice,
  finalPrice,
  hasDiscount,
  discountPercent,
}: ProductPriceProps) {
  return (
    <div className="border-border border-b pt-8 pb-5">
      {hasDiscount && basePrice != null && (
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-base line-through">
            {formatPrice(basePrice)}
          </span>
          {discountPercent > 0 && (
            <Badge variant="destructive" className="font-vazir-bold">
              {toPersianNum(discountPercent)}٪
            </Badge>
          )}
        </div>
      )}
      <span className="font-vazir-bold text-2xl">
        {finalPrice != null ? formatPrice(finalPrice) : "ناموجود"}
      </span>
    </div>
  );
}

type ProductAttributesProps = {
  attributes: ProcessedAttribute[];
  selectedAttrs: Record<string, string>;
  onSelectAttribute: (key: string, value: string) => void;
};

function ProductAttributes({
  attributes,
  selectedAttrs,
  onSelectAttribute,
}: ProductAttributesProps) {
  if (attributes.length === 0) return null;

  return (
    <div className="space-y-5 pt-6">
      {attributes.map((attr) => (
        <div key={attr.key} className="space-y-2">
          <span className="text-muted-foreground block text-sm font-medium">
            {attr.label}:
          </span>

          {attr.isColor ? (
            <RadioGroup
              value={selectedAttrs[attr.key] ?? ""}
              onValueChange={(val) => onSelectAttribute(attr.key, String(val))}
              className="flex flex-row flex-wrap gap-2.5"
            >
              {attr.values.map((val) => {
                const colorHex =
                  COLOR_MAP[val.value] ?? COLOR_MAP[val.label] ?? val.value;
                return (
                  <RadioGroupItem
                    key={val.value}
                    value={val.value}
                    aria-label={val.label}
                    title={val.label}
                    className={cn(
                      "border-border/80 size-7 rounded-full border transition-all",
                      "cursor-pointer hover:scale-105",
                      "data-checked:ring-primary data-checked:ring-offset-background data-checked:ring-2 data-checked:ring-offset-2",
                      "[&_[data-slot=radio-group-indicator]>span]:bg-white [&_[data-slot=radio-group-indicator]>span]:mix-blend-difference",
                    )}
                    style={{ backgroundColor: colorHex }}
                  />
                );
              })}
            </RadioGroup>
          ) : (
            <div className="flex flex-wrap gap-2">
              {attr.values.map((val) => {
                const selected = selectedAttrs[attr.key] === val.value;
                return (
                  <Button
                    key={val.value}
                    type="button"
                    size="sm"
                    variant={selected ? "default" : "outline"}
                    onClick={() => onSelectAttribute(attr.key, val.value)}
                    aria-pressed={selected}
                    className="min-w-12"
                  >
                    {val.label}
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

type ProductPurchaseActionsProps = {
  quantity: number;
  stock: number;
  inStock: boolean;
  canAddToCart: boolean;
  justAdded: boolean;
  buttonLabel: string;
  onIncrement: () => void;
  onDecrement: () => void;
  onAddToCart: () => void;
};

function ProductPurchaseActions({
  quantity,
  stock,
  inStock,
  canAddToCart,
  justAdded,
  buttonLabel,
  onIncrement,
  onDecrement,
  onAddToCart,
}: ProductPurchaseActionsProps) {
  return (
    <div className="flex items-stretch gap-3 py-12">
      <div className="border-input flex h-11 items-center overflow-hidden rounded-md border">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-10 rounded-none"
          onClick={onIncrement}
          disabled={quantity >= stock || !inStock}
          aria-label="افزایش تعداد"
        >
          <Plus className="h-4 w-4" />
        </Button>
        <span className="w-10 text-center text-sm font-medium tabular-nums">
          {toPersianNum(quantity)}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-10 rounded-none"
          onClick={onDecrement}
          disabled={quantity <= 1}
          aria-label="کاهش تعداد"
        >
          <Minus className="h-4 w-4" />
        </Button>
      </div>

      <Button
        onClick={onAddToCart}
        disabled={!canAddToCart}
        className="h-11 flex-1 gap-2"
        size="lg"
      >
        {justAdded ? (
          <>
            <Check className="h-4 w-4" />
            {buttonLabel}
          </>
        ) : (
          <>
            <ShoppingCart className="h-4 w-4" />
            {buttonLabel}
          </>
        )}
      </Button>
    </div>
  );
}
