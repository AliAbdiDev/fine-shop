import { type Product } from "@/core/types/entities.types";

import { ProductCard, ProductCardSkeletons } from "../card/ProductCard";

interface ProductGridProps {
  products?: Product[];
  isPending?: boolean;
  isFetchingNextPage?: boolean;
}

export function ProductGrid({
  products = [],
  isPending = false,
  isFetchingNextPage = false,
}: ProductGridProps) {
  if (isPending) {
    return (
      <div className="3xl:grid-cols-4 grid gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        <ProductCardSkeletons number={6} />
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="text-muted-foreground py-12 text-center">
        محصولی یافت نشد.
      </div>
    );
  }

  return (
    <div className="3xl:grid-cols-4 grid gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
      {products.map((product) => {
        return <ProductCard key={product.id} product={product} />;
      })}

      {isFetchingNextPage && <ProductCardSkeletons number={3} />}
    </div>
  );
}
