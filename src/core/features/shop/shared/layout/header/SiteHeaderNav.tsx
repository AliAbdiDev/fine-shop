"use client";

import { type Route } from "next";

import Link from "next/link";

import { cn } from "cn";
import { BadgePercent } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { Separator } from "@/core/components/ui/separator";
import { getCategoryRoute, ROUTES } from "@/core/constants/misc";
import { useCategories } from "@/core/services/domains/categories/categories-queries";
import { type Categorys } from "@/core/types/entities.types";

import { DesktopAllCategories, MobileAllCategories } from "./AllCategories";

function DesktopNav({
  className,
  categories,
}: {
  className?: string;
  categories: Categorys;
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
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-3 overflow-x-auto laptop:gap-5">
            <Link
              href={ROUTES.SHOP as Route}
              className="text-foreground hover:text-primary text-2xs shrink-0 whitespace-nowrap transition-colors laptop:text-xs"
            >
              کل محصولات
            </Link>
            {categories.slice(0, 5).map((cat) => (
              <Link
                key={cat.id}
                href={getCategoryRoute(cat.slug)}
                className="text-foreground hover:text-primary text-2xs shrink-0 whitespace-nowrap transition-colors laptop:text-xs"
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
  categories: Categorys;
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
      <div className="border-border bg-card shop-section-space border-b py-4 max-tablet:hidden">
        <div className="flex items-center gap-4">
          <div className="bg-muted h-9 w-36 animate-pulse rounded-md" />
          <div className="bg-border h-4 w-px shrink-0" />
          <div className="flex w-full items-center justify-between">
            <div className="flex items-center gap-3 laptop:gap-5">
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

      <div className="border-border bg-card shop-section-space border-b py-4 tablet:hidden">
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

  const categories: Categorys = data?.ok && data.data ? data.data : [];

  return (
    <>
      <DesktopNav className="max-tablet:hidden" categories={categories} />
      <MobileNav className="tablet:hidden" categories={categories} />
    </>
  );
}

