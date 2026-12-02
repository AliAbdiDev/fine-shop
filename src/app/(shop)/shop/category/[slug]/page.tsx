import { cache, Suspense } from "react";

import { type Metadata } from "next";

import { notFound } from "next/navigation";

import { type SearchParams } from "nuqs/server";

import { BRAND_NAME } from "@/core/constants/misc";
import { ExploreCatalog } from "@/core/features/shop/components/shop-explore";
import {
  hasAnyQueryParam,
  loadFilterSearchParams,
} from "@/core/features/shop/components/shop-explore/filterSearchParams";
import { getAllCategories } from "@/core/services/domains/categories/categories-cache";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
};

const getCategoryBySlug = cache(async (rawSlug: string) => {
  const decodedSlug = decodeURIComponent(rawSlug);
  const categoriesRes = await getAllCategories();

  if (!categoriesRes.ok || !categoriesRes.data) {
    return { decodedSlug, category: null };
  }

  const category =
    categoriesRes.data.find(
      (c) => c.slug === decodedSlug || c.name === decodedSlug,
    ) ?? null;

  return { decodedSlug, category };
});

export async function generateMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  const [{ slug }, filters] = await Promise.all([
    params,
    loadFilterSearchParams(searchParams),
  ]);

  const { decodedSlug, category } = await getCategoryBySlug(slug);

  if (!category) {
    return {
      title: `دسته‌بندی یافت نشد | ${BRAND_NAME}`,
      robots: { index: false, follow: false },
    };
  }

  const categoryTitle = category.name;
  const title = `خرید و قیمت محصولات ${categoryTitle} | ${BRAND_NAME}`;
  const description = `مشاهده، مقایسه و خرید انواع محصولات ${categoryTitle} با بهترین قیمت، ضمانت بازگشت و ارسال سریع در فروشگاه ${BRAND_NAME}.`;
  const canonicalUrl = `/shop/category/${encodeURIComponent(decodedSlug)}`;
  const isFiltered = hasAnyQueryParam(filters);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: isFiltered
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      siteName: BRAND_NAME,
      locale: "fa_IR",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const { decodedSlug, category } = await getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const categoryUrl = `${siteUrl}/shop/category/${encodeURIComponent(decodedSlug)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "خانه",
            item: `${siteUrl}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "فروشگاه",
            item: `${siteUrl}/shop`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: category.name,
            item: categoryUrl,
          },
        ],
      },
      {
        "@type": "CollectionPage",
        name: `محصولات ${category.name}`,
        description: `خرید و مقایسه انواع محصولات ${category.name} در ${BRAND_NAME}`,
        url: categoryUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <Suspense>
        <ExploreCatalog
          initialCategory={decodedSlug}
          categoryName={category.name}
        />
      </Suspense>
    </>
  );
}
