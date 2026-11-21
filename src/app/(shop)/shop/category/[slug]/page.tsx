import { Suspense } from "react";

import { type Metadata } from "next";

import { BRAND_NAME } from "@/core/constants/misc";
import { ExploreCatalog } from "@/core/features/shop/components/shop-explore/ExploreCatalog";
import { getAllCategories } from "@/core/services/server/categorie";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);

  const categoriesRes = await getAllCategories();
  const category = categoriesRes.data?.find(
    (c) => c.slug === decodedSlug || c.name === decodedSlug,
  );

  const categoryTitle = category?.name ?? decodedSlug;
  const title = `خرید و قیمت محصولات ${categoryTitle} | ${BRAND_NAME}`;
  const description = `مشاهده، مقایسه و خرید انواع محصولات ${categoryTitle} با بهترین قیمت، ضمانت بازگشت و ارسال سریع در فروشگاه ${BRAND_NAME}.`;
  const canonicalUrl = `/shop/category/${decodedSlug}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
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
  const decodedSlug = decodeURIComponent(slug);

  const categoriesRes = await getAllCategories();
  const category = categoriesRes.data?.find(
    (c) => c.slug === decodedSlug || c.name === decodedSlug,
  );

  return (
    <Suspense>
      <ExploreCatalog
        initialCategory={decodedSlug}
        categoryName={category?.name}
      />
    </Suspense>
  );
}
