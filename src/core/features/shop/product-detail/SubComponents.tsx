/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState } from "react";

import {
  Check,
  ChevronDown,
  ChevronUp,
  ImageIcon,
  Minus,
  Plus,
  ShoppingBag,
  ZoomIn,
} from "lucide-react";
import "yet-another-react-lightbox/styles.css";

import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/core/components/ui/radio-group";
import {
  COLOR_PALETTE,
  type ColorNames,
} from "@/core/constants/product-attribute-colors";
import { type ProductColorResponse } from "@/core/contracts/product";
import { cn, toPersianNum } from "@/core/utils/helpers";

import type { ProcessedAttribute } from "./utils";

const formatPrice = (n: number) => `${toPersianNum(n)} تومان`;

export type ProductGalleryProps = {
  images: string[];
  productName: string;
  lightboxIndex: number;
  onOpenLightbox: (index: number) => void;
};

export function ProductGallery({
  images,
  productName,
  onOpenLightbox,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex < images.length ? activeIndex : 0;

  return (
    <div className="flex flex-col items-center gap-3">
      {images.length > 0 ? (
        <button
          type="button"
          onClick={() => onOpenLightbox(safeIndex)}
          className="group border-border bg-muted focus-visible:ring-ring relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-xl border focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          aria-label="بزرگ‌نمایی تصویر محصول"
        >
          <img
            src={images[safeIndex]}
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
        <div className="border-border bg-muted flex aspect-[4/3] w-full items-center justify-center rounded-xl border">
          <ImageIcon className="text-muted-foreground size-20 opacity-40" />
        </div>
      )}

      {images.length > 1 && (
        <div
          className="flex items-center justify-center gap-2"
          role="tablist"
          aria-label="تصاویر محصول"
        >
          {images.map((src, i) => {
            const isActive = safeIndex === i;
            return (
              <button
                key={`${src}-${i}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`تصویر ${toPersianNum(i + 1)}`}
                onClick={() => setActiveIndex(i)}
                className={cn(
                  "focus-visible:ring-primary h-2 rounded-full transition-all focus-visible:ring-2 focus-visible:outline-none",
                  isActive
                    ? "bg-primary w-6"
                    : "bg-muted-foreground/40 hover:bg-muted-foreground w-2",
                )}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProductMobileCarousel({
  images,
  productName,
  onOpenLightbox,
}: Omit<ProductGalleryProps, "lightboxIndex">) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleDotClick = (index: number) => {
    setActiveIndex(index);
    const el = carouselRef.current;
    if (!el) return;
    const dir = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollTo({ left: dir * index * el.clientWidth, behavior: "smooth" });
  };

  return (
    <section
      aria-label="تصاویر محصول"
      className="flex flex-col items-center gap-3 lg:hidden"
    >
      {images.length > 0 ? (
        <div
          ref={carouselRef}
          className="border-border bg-card flex w-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded-2xl border [&::-webkit-scrollbar]:hidden"
        >
          {images.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => onOpenLightbox(i)}
              className="aspect-[4/3] w-full shrink-0 snap-center overflow-hidden focus:outline-none"
              aria-label={`بزرگ‌نمایی تصویر ${toPersianNum(i + 1)}`}
            >
              <img
                src={src}
                alt={`${productName} - ${toPersianNum(i + 1)}`}
                loading={i === 0 ? "eager" : "lazy"}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : (
        <div className="border-border bg-muted flex aspect-[4/3] w-full items-center justify-center rounded-2xl border">
          <ImageIcon className="text-muted-foreground size-16 opacity-40" />
        </div>
      )}

      {images.length > 1 && (
        <div
          className="flex items-center justify-center gap-2"
          role="tablist"
          aria-label="انتخاب تصویر"
        >
          {images.map((src, i) => {
            const isActive = activeIndex === i;
            return (
              <button
                key={`dot-${src}-${i}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`تصویر ${toPersianNum(i + 1)}`}
                onClick={() => handleDotClick(i)}
                className={cn(
                  "h-2 rounded-full transition-all focus-visible:outline-none",
                  isActive ? "bg-primary w-6" : "bg-muted-foreground/40 w-2",
                )}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ProductDescription({ description }: { description?: string }) {
  const [expanded, setExpanded] = useState(false);

  if (!description) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-vazir-bold text-foreground text-lg lg:text-xl">
        توضیحات تکمیلی و بررسی تخصصی
      </h2>
      <div className={cn("max-w-prose", !expanded && "relative pb-8")}>
        <p
          className={cn(
            "text-foreground/80 text-[16px] leading-8 text-pretty",
            !expanded && "line-clamp-3",
          )}
        >
          {description}
        </p>
        <div
          className={cn(
            expanded
              ? "flex justify-center pt-2"
              : "via-background/90 to-background absolute inset-x-0 bottom-0 flex h-16 items-end justify-center bg-linear-to-b from-transparent",
          )}
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="text-primary hover:bg-primary/10 hover:text-primary gap-1 rounded-full"
          >
            <span>{expanded ? "کمتر" : "بیشتر"}</span>
            {expanded ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}

export type ProductMobileStickyBarProps = {
  basePrice: number | null;
  finalPrice: number | null;
  hasDiscount: boolean;
  discountPercent: number;
  canAddToCart: boolean;
  justAdded: boolean;
  buttonLabel: string;
  onAddToCart: () => void;
};

export function ProductMobileStickyBar({
  basePrice,
  finalPrice,
  hasDiscount,
  discountPercent,
  canAddToCart,
  justAdded,
  buttonLabel,
  onAddToCart,
}: ProductMobileStickyBarProps) {
  return (
    <div className="bg-card border-border fixed inset-x-0 bottom-0 z-30 border-t px-4 py-3 shadow-lg lg:hidden">
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          onClick={onAddToCart}
          disabled={!canAddToCart}
          className="h-11 flex-1 gap-2 rounded-xl"
        >
          {justAdded ? (
            <Check className="size-4" />
          ) : (
            <ShoppingBag className="size-4" />
          )}
          <span className="whitespace-nowrap">{buttonLabel}</span>
        </Button>

        <div className="flex shrink-0 flex-col items-end gap-0.5">
          {hasDiscount && basePrice != null && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground text-xs tabular-nums line-through">
                {toPersianNum(basePrice)}
              </span>
              {discountPercent > 0 && (
                <Badge
                  variant="destructive"
                  className="font-vazir-bold rounded-full px-1.5 py-0 text-[11px] tabular-nums"
                >
                  {toPersianNum(discountPercent)}٪
                </Badge>
              )}
            </div>
          )}
          <span className="font-vazir-bold text-foreground text-base whitespace-nowrap tabular-nums">
            {finalPrice != null ? formatPrice(finalPrice) : "ناموجود"}
          </span>
        </div>
      </div>
    </div>
  );
}

export type ProductPriceProps = {
  basePrice: number | null;
  finalPrice: number | null;
  hasDiscount: boolean;
  discountPercent: number;
};

export function ProductPrice({
  basePrice,
  finalPrice,
  hasDiscount,
  discountPercent,
}: ProductPriceProps) {
  return (
    <div className="flex flex-col gap-1">
      {hasDiscount && basePrice != null && (
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-sm tabular-nums line-through">
            {formatPrice(basePrice)}
          </span>
          {discountPercent > 0 && (
            <Badge
              variant="destructive"
              className="font-vazir-bold rounded-full tabular-nums"
            >
              {toPersianNum(discountPercent)}٪
            </Badge>
          )}
        </div>
      )}
      <span className="font-vazir-bold text-foreground text-2xl tabular-nums lg:text-[28px]">
        {finalPrice != null ? formatPrice(finalPrice) : "ناموجود"}
      </span>
    </div>
  );
}

export type ProductColorsProps = {
  colors: ProductColorResponse[];
  selectedColor: string;
  activeColor: ProductColorResponse | null;
  onSelectColor: (value: string) => void;
};

export function ProductColors({
  colors,
  selectedColor,
  activeColor,
  onSelectColor,
}: ProductColorsProps) {
  const validColors = colors.filter((c) => Boolean(c.value));
  if (validColors.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-sm">
        <span className="text-muted-foreground">رنگ:</span>
        {activeColor?.label && (
          <span className="text-foreground font-medium">
            {activeColor.label}
          </span>
        )}
      </div>

      <RadioGroup
        value={selectedColor}
        onValueChange={(val) => onSelectColor(String(val))}
        className="flex flex-row flex-wrap gap-2.5"
      >
        {validColors.map((color) => {
          const fallbackHex =
            COLOR_PALETTE[color.value.toLowerCase() as ColorNames]?.mainColor;
          const swatchHex = color.hex || fallbackHex;

          return (
            <RadioGroupItem
              key={color.value}
              value={color.value}
              aria-label={color.label || color.value}
              title={color.label || color.value}
              className={cn(
                "border-primary/70 size-7 rounded-full border transition-all",
                "cursor-pointer hover:scale-105",
                "data-checked:ring-primary data-checked:ring-offset-background data-checked:ring-2 data-checked:ring-offset-2",
                "[&_[data-slot=radio-group-indicator]>span]:bg-white [&_[data-slot=radio-group-indicator]>span]:mix-blend-difference",
              )}
              style={swatchHex ? { backgroundColor: swatchHex } : undefined}
            />
          );
        })}
      </RadioGroup>
    </div>
  );
}

export type ProductAttributesProps = {
  attributes: ProcessedAttribute[];
  selectedAttrs: Record<string, string>;
  onSelectAttribute: (key: string, value: string) => void;
};

export function ProductAttributes({
  attributes,
  selectedAttrs,
  onSelectAttribute,
}: ProductAttributesProps) {
  if (attributes.length === 0) return null;

  return (
    <div className="space-y-5">
      {attributes.map((attr) => (
        <div key={attr.key} className="space-y-2">
          <span className="text-muted-foreground block text-sm">
            {attr.label}:
          </span>

          {attr.isColor &&
          attr.values.some((val) =>
            Boolean(
              COLOR_PALETTE[val.value.toLowerCase() as ColorNames]?.mainColor,
            ),
          ) ? (
            <RadioGroup
              value={selectedAttrs[attr.key] ?? ""}
              onValueChange={(val) => onSelectAttribute(attr.key, String(val))}
              className="flex flex-row flex-wrap gap-2.5"
            >
              {attr.values.map((val) => {
                const colorHex =
                  COLOR_PALETTE[val.value as ColorNames]?.mainColor;

                return (
                  <RadioGroupItem
                    key={val.value}
                    value={val.value}
                    aria-label={val.label}
                    title={val.label}
                    className={cn(
                      "border-primary/70 size-7 rounded-full border transition-all",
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

export type ProductPurchaseActionsProps = {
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

export function ProductPurchaseActions({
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
    <div className="flex items-center gap-3">
      <Button
        onClick={onAddToCart}
        disabled={!canAddToCart}
        className="h-12 flex-1 gap-2 rounded-xl"
        size="lg"
      >
        {justAdded ? (
          <>
            <Check className="h-4 w-4" />
            {buttonLabel}
          </>
        ) : (
          <>
            <ShoppingBag className="h-4 w-4" />
            {buttonLabel}
          </>
        )}
      </Button>

      <div className="border-border bg-card flex h-12 shrink-0 items-center overflow-hidden rounded-xl border px-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-sm"
          onClick={onDecrement}
          disabled={quantity <= 1}
          aria-label="کاهش تعداد"
        >
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-9 text-center text-sm font-semibold tabular-nums">
          {toPersianNum(quantity)}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-sm"
          onClick={onIncrement}
          disabled={quantity >= stock || !inStock}
          aria-label="افزایش تعداد"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
