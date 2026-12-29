"use client";

import { type Route } from "next";

import Link from "next/link";

import { cn } from "cn";
import { BadgePercent } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { Separator } from "@/core/components/ui/separator";
import { getCategoryRoute, ROUTES } from "@/core/constants/misc";
import { type Categories } from "@/core/contracts/category";
import { useCategories } from "@/core/services/domains/categories/categories-queries";

import { DesktopAllCategories, MobileAllCategories } from "./AllCategories";

function DesktopNav({
  className,
  categories,
}: {
  className?: string;
  categories: Categories;
}) {
  return (
    <nav
      className={cn(
        "border-border bg-card shop-section-space border-b py-2",
        className,
      )}
    >
      <div className="flex items-center gap-4">
        <DesktopAllCategories categories={categories} />
        <Separator orientation="vertical" className="shrink-0" />
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <div className="laptop:gap-5 flex min-w-0 items-center gap-3 overflow-x-auto">
            <Link
              href={ROUTES.SHOP as Route}
              className="text-foreground hover:text-primary text-2xs laptop:text-xs shrink-0 whitespace-nowrap transition-colors"
            >
              کل محصولات
            </Link>
            {categories.slice(0, 5).map((cat) => (
              <Link
                key={cat.id}
                href={getCategoryRoute(cat.slug)}
                className="text-foreground hover:text-primary text-2xs laptop:text-xs shrink-0 whitespace-nowrap transition-colors"
              >
                {cat.name}
              </Link>
            ))}
          </div>
          <Button
            variant="ghost"
            className="font-vazir-bold text-primary hover:text-primary shrink-0 text-[13px] hover:bg-transparent"
            render={<Link href={(ROUTES.SHOP + "?sort=descending") as Route} />}
            nativeButton={false}
          >
            <BadgePercent />
            پیشنهادهای ویژه
          </Button>
        </div>
      </div>
    </nav>
  );
}

function MobileNav({
  className,
  categories,
}: {
  className?: string;
  categories: Categories;
}) {
  return (
    <nav
      className={cn(
        "border-border bg-card shop-section-space border-b py-4",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <MobileAllCategories categories={categories} />
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            className="font-vazir-bold text-primary hover:text-primary text-2xs shrink-0 px-0 hover:bg-transparent"
            render={<Link href={(ROUTES.SHOP + "?sort=descending") as Route} />}
            nativeButton={false}
          >
            پیشنهادهای ویژه
          </Button>
          <Button
            variant="ghost"
            className="font-vazir-bold text-2xs h-auto shrink-0 gap-1.5 px-0 hover:bg-transparent"
            render={<Link href={(ROUTES.SHOP + "?sort=popular") as Route} />}
            nativeButton={false}
          >
            محبوب ترین ها
          </Button>
        </div>
      </div>
    </nav>
  );
}

function NavSkeleton() {
  return (
    <>
      <div className="border-border bg-card shop-section-space max-tablet:hidden border-b py-4">
        <div className="flex items-center gap-4">
          <div className="bg-muted h-9 w-36 animate-pulse rounded-md" />
          <div className="bg-border h-4 w-px shrink-0" />
          <div className="flex w-full items-center justify-between">
            <div className="laptop:gap-5 flex items-center gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-muted h-3 w-14 animate-pulse rounded"
                />
              ))}
            </div>
            <div className="bg-muted h-4 w-28 animate-pulse rounded" />
          </div>
        </div>
      </div>

      <div className="border-border bg-card shop-section-space tablet:hidden border-b py-4">
        <div className="flex items-center justify-between">
          <div className="bg-muted h-9 w-32 animate-pulse rounded-md" />
          <div className="flex items-center gap-4">
            <div className="bg-muted h-4 w-24 animate-pulse rounded" />
            <div className="bg-muted h-4 w-16 animate-pulse rounded" />
          </div>
        </div>
      </div>
    </>
  );
}

export function SiteHeaderNav() {
  const { data, isPending } = useCategories();

  if (isPending) {
    return <NavSkeleton />;
  }

  const categories: Categories = data?.data ?? [];

  return (
    <>
      <DesktopNav className="max-tablet:hidden" categories={categories} />
      <MobileNav className="tablet:hidden" categories={categories} />
    </>
  );
}
