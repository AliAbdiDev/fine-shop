import { type Route } from "next";

import { VerticalCard } from "@/core/components/custom/verticalCard";
import { Badge } from "@/core/components/ui/badge";
import { Skeleton } from "@/core/components/ui/skeleton";
import { ROUTES } from "@/core/constants/misc";
import { type Image, type Product } from "@/core/types/entities.types";
import { toPersianNum } from "@/core/utils/helpers";

import { AddToCartButton } from "./AddToCartButton";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export function ProductCard({ product, priority }: ProductCardProps) {
  const hasDiscount = product.discountedPrice !== null;

  const discount = hasDiscount
    ? Math.round(
        ((product.basePrice - product.discountedPrice!) / product.basePrice) *
          100,
      )
    : 0;

  const price = product.discountedPrice ?? null;
  const image = product.images?.[0] as Image;

  return (
    <div className="keen-slider__slide">
      <VerticalCard
        image={image?.url || ""}
        imageAlt={image?.alt ?? product.name ?? ""}
        href={`${ROUTES.SHOP}/${product.id}` as Route}
        aspect="square"
        className="h-full"
        mediaClassName="bg-secondary"
        priority={priority}
        mediaOverlay={
          discount > 0 ? (
            <Badge
              variant="destructive"
              className="absolute top-2.5 left-2.5 rounded-full px-2 text-xs font-bold"
            >
              {toPersianNum(discount)}٪
            </Badge>
          ) : null
        }
        // badge={category}
        title={product.name}
        headerClassName="p-3.5 pb-1"
        footerClassName="p-3.5 pt-0"
        footer={
          <div className="flex w-full items-end justify-between gap-2">
            <div className="flex flex-col">
              {hasDiscount && (
                <span className="text-muted-foreground text-xs line-through">
                  {toPersianNum(product.basePrice)}
                </span>
              )}
              <span className="font-vazir-bold text-base">
                {toPersianNum(price)}
                <span className="text-muted-foreground mr-1 text-xs font-normal">
                  تومان
                </span>
              </span>
            </div>
            <AddToCartButton
              product={product}
              disabled={product.isAvailable === false}
              showToast
            />
          </div>
        }
      />
    </div>
  );
}

export const ProductCardSkeleton = () => (
  <div className="border-border bg-card flex flex-col space-y-3 overflow-hidden rounded-lg border p-3.5">
    <Skeleton className="aspect-4/3 h-60 w-full rounded-md" />
    <Skeleton className="h-4 w-3/4" />
    <Skeleton className="h-3 w-1/2" />
    <div className="flex items-center justify-between pt-2">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="size-9 rounded-md" />
    </div>
  </div>
);
export const ProductCardSkeletons = ({ number = 3 }: { number: number }) => {
  if (number <= 0) return <ProductCardSkeleton />;

  return Array.from({ length: number }).map((_, i) => {
    return <ProductCardSkeleton key={i} />;
  });
};
