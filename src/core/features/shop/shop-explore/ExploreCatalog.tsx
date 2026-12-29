"use client";

import { useEffect, useState } from "react";

import { type Route } from "next";

import Link from "next/link";

import { ArrowUp } from "lucide-react";
import { useInView } from "react-intersection-observer";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/core/components/ui/breadcrumb";
import { Button } from "@/core/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/core/components/ui/sheet";
import { ROUTES } from "@/core/constants/misc";
import { type ProductListItemResponse } from "@/core/contracts/product";
import {
  ProductCard,
  ProductCardSkeletons,
} from "@/core/features/shop/shared/card/ProductCard";
import { useScrollToTop } from "@/core/hooks/useScrollToTop";
import { useCategories } from "@/core/services/domains/categories/categories-queries";
import { useInfiniteProducts } from "@/core/services/domains/products/products-queries";

import {
  FilterSidebar,
  MobileFilterPanel,
  MobileFilterTrigger,
} from "./FilterPanel";
import { useCatalogFilterProps, useFilters } from "./useExploreFilters";

export interface ExploreCatalogProps {
  initialCategory?: string;
  categoryName?: string;
}

function ProductGrid({
  products = [],
  isPending = false,
  isFetchingNextPage = false,
}: {
  products?: ProductListItemResponse[];
  isPending?: boolean;
  isFetchingNextPage?: boolean;
}) {
  if (isPending) {
    return (
      <div className="3xl:grid-cols-4 tablet-sm:grid-cols-2 tablet-sm:gap-4 desktop:grid-cols-3 grid gap-2">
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
    <div className="3xl:grid-cols-4 tablet-sm:grid-cols-2 tablet-sm:gap-4 desktop:grid-cols-3 grid gap-2">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}

      {isFetchingNextPage && <ProductCardSkeletons number={3} />}
    </div>
  );
}

export function ExploreCatalog({
  initialCategory,
  categoryName,
}: ExploreCatalogProps) {
  const [open, setOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const { data: categories } = useCategories();

  const { filters, apiQuery, activeCount, setSort } =
    useFilters(initialCategory);

  const sort = filters.sort;
  const activeCategory = initialCategory ?? filters.category ?? undefined;

  const currentCategory = categories?.data?.find(
    (c) => c.slug === activeCategory || c.name === activeCategory,
  );
  const categoryLabel = categoryName ?? currentCategory?.name ?? activeCategory;

  const { data, isPending, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInfiniteProducts({
      pageSize: 12,
      ...apiQuery,
    });

  const { ref, inView } = useInView({ rootMargin: "200px" });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 200);
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = useScrollToTop();

  const filterProps = useCatalogFilterProps();
  const products = data?.pages.flatMap((page) => page.data.results) ?? [];

  return (
    <div className="mx-auto px-4 pt-1 pb-6">
      <div className="laptop:flex-row flex flex-col gap-5">
        <FilterSidebar {...filterProps} />

        <div className="flex-1 space-y-4">
          <div className="laptop:hidden flex items-center justify-between">
            <MobileFilterTrigger
              onOpen={() => setOpen(true)}
              activeCount={activeCount}
            />
          </div>

          <div className="space-y-2">
            <Breadcrumb className="*:text-2xs pr-2">
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<Link href={ROUTES.HOME as Route} />}>
                    خانه
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator>/</BreadcrumbSeparator>
                {activeCategory ? (
                  <>
                    <BreadcrumbItem>
                      <BreadcrumbLink
                        render={<Link href={ROUTES.SHOP as Route} />}
                      >
                        کل محصولات
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator>/</BreadcrumbSeparator>
                    <BreadcrumbItem>
                      <BreadcrumbPage>{categoryLabel}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                ) : (
                  <BreadcrumbItem>
                    <BreadcrumbPage>فروشگاه</BreadcrumbPage>
                  </BreadcrumbItem>
                )}
              </BreadcrumbList>
            </Breadcrumb>

            <div className="bg-card border-border flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border p-1 px-3">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setSort("descending")}
                  className={sort === "descending" ? "underline" : ""}
                >
                  خوش قیمت ترین
                </Button>
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setSort("popular")}
                  className={sort === "popular" ? "underline" : ""}
                >
                  محبوب ترین
                </Button>
              </div>
            </div>
          </div>

          <ProductGrid
            products={products}
            isPending={isPending}
            isFetchingNextPage={isFetchingNextPage}
          />

          {hasNextPage && (
            <div ref={ref} className="h-10 w-full" aria-hidden="true" />
          )}
        </div>
      </div>

      {showScrollTop && (
        <Button
          type="button"
          onClick={scrollToTop}
          size="default"
          variant="outline"
          className="border-primary/60 hover:border-primary fixed bottom-6 left-6 z-50 rounded-md border shadow-lg"
          aria-label="رفتن به ابتدای لیست"
        >
          <ArrowUp className="text-primary h-5 w-5 stroke-3" />
        </Button>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] rounded-t-2xl p-0">
          <SheetHeader className="border-border border-b px-5 py-4">
            <SheetTitle className="font-vazir-bold text-base">
              فیلترها
            </SheetTitle>
          </SheetHeader>
          <div className="max-h-[calc(85vh-5rem)] overflow-y-auto pt-2">
            <MobileFilterPanel {...filterProps} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
