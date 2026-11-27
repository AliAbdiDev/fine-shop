import { Suspense } from "react";

import { type Metadata } from "next";

import { type SearchParams } from "nuqs/server";

import { ExploreCatalog } from "@/core/features/shop/components/shop-explore/ExploreCatalog";
import {
  hasAnyQueryParam,
  loadFilterSearchParams,
} from "@/core/features/shop/components/shop-explore/filterSearchParams";

interface ShopPageProps {
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({
  searchParams,
}: ShopPageProps): Promise<Metadata> {
  const filters = await loadFilterSearchParams(searchParams);
  const isFiltered = hasAnyQueryParam(filters);

  return {
    title: "فروشگاه",
    alternates: {
      canonical: "/shop",
    },
    robots: isFiltered
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="p-4">در حال بارگذاری…</div>}>
      <ExploreCatalog />
    </Suspense>
  );
}
