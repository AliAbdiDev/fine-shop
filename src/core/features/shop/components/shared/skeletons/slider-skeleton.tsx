import { ProductCardSkeletons } from "../../card/ProductCard";

export function SliderSkeleton() {
  return (
    <div className="overflow-hidden">
      <div className="flex gap-3 sm:gap-3 md:gap-5">
        <ProductCardSkeletons number={4} />
      </div>
    </div>
  );
}
