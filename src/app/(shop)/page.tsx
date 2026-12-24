import { Suspense } from "react";

import { CategoriesSection } from "@/core/features/shop/landing/categories-section";
import { FeaturesSection } from "@/core/features/shop/landing/features-section";
import { HeroSection } from "@/core/features/shop/landing/hero/hero-section";
import { LifestyleSection } from "@/core/features/shop/landing/lifestyle-section";
import { NewsletterSection } from "@/core/features/shop/landing/newsletter-section";
import {
  EconomicalSlider,
  PopularSlider,
} from "@/core/features/shop/landing/product-sliders";
import { ReviewsSection } from "@/core/features/shop/landing/reviews-section";
import { SectionSlider } from "@/core/features/shop/shared/Section";
import { SliderSkeleton } from "@/core/features/shop/shared/skeletons/slider-skeleton";

export default function LandingPage() {
  return (
    <div className="space-y-8 pb-6 tablet-sm:space-y-12">
      <section className="shop-section-space">
        <HeroSection />
      </section>

      <section className="shop-section-space">
        <CategoriesSection />
      </section>

      <Suspense
        fallback={
          <SectionSlider tone="secondary">
            <SliderSkeleton />
          </SectionSlider>
        }
      >
        <EconomicalSlider />
      </Suspense>

      <Suspense
        fallback={
          <SectionSlider tone="card">
            <SliderSkeleton />
          </SectionSlider>
        }
      >
        <PopularSlider />
      </Suspense>

      <section className="shop-section-space">
        <LifestyleSection />
      </section>

      <section className="shop-section-space">
        <FeaturesSection />
      </section>

      <section className="shop-section-space">
        <ReviewsSection />
      </section>

      <section className="shop-section-space">
        <NewsletterSection />
      </section>
    </div>
  );
}
