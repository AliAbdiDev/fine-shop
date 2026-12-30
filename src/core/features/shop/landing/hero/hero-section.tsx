import Link from "next/link";

import { ArrowLeft, Flame, Sparkles } from "lucide-react";

import { Button } from "@/core/components/ui/button";

import { HeroSlider, type HeroSlide } from "./hero-slider";

const slides: HeroSlide[] = [
  {
    src: "/images/landing/hero1.webp",
    alt: "هدفون، کوله و کفش منتخب",
  },
  {
    src: "/images/landing/hero2.webp",
    alt: "محصولات فصل جدید",
  },
  {
    src: "/images/landing/hero3.webp",
    alt: "کالکشن تازه بارزونو",
  },
];

export function HeroSection() {
  return (
    <div className="relative overflow-hidden">
      <div className="mx-auto grid items-center gap-8 tablet:grid-cols-2 tablet:gap-10">
        {/* ── Text column — fully server-rendered, zero JS ── */}
        <div className="flex flex-col items-start gap-4 text-right tablet:gap-5">
          <div className="text-primary font-vazir-bold flex items-center justify-start text-xs">
            <span className="bg-primary ml-2 h-0.5 w-5.5" />
            کمی تازه‌تر، کمی دل‌چسب‌تر
          </div>

          <h1 className="font-vazir-bold text-xl leading-tight tracking-tight tablet-sm:text-2xl laptop:text-[40px]">
            حال خوب، از انتخاب‌های
            <br />
            کوچک شروع می‌شود.
          </h1>

          <p className="text-muted-foreground max-w-md text-xs leading-relaxed tablet-sm:text-sm tablet:text-base">
            از خانه تا محیط کار، از پوشاک تا لوازم خانگی، انتخاب‌های تازه برای
            ساختن روزهای بهتر.
          </p>

          <div className="flex w-full gap-1 max-tablet:pe-1 tablet-sm:w-auto tablet-sm:gap-3">
            <Button
              size="lg"
              className="gap-2 rounded-full max-tablet:w-1/2"
              render={<Link href="/shop" />}
              nativeButton={false}
            >
              خرید کنید
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="gap-2 rounded-full bg-transparent max-tablet:w-1/2"
              render={<Link href="/shop" />}
              nativeButton={false}
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              کشف بارزونو
            </Button>
          </div>

          <div className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs">
            <Flame className="text-primary h-3.5 w-3.5" aria-hidden />
            تا ۳۰٪ تخفیف روی انتخاب‌های این هفته
          </div>
        </div>

        {/* ── Slider column — client island ── */}
        <div className="hidden w-full tablet:block">
          <HeroSlider slides={slides} />
        </div>
      </div>
    </div>
  );
}
