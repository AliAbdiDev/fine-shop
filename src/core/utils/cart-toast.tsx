import { type Route } from "next";

import Link from "next/link";

import { toast } from "sonner";

import { ROUTES } from "@/core/constants/misc";

export function showAddToCartToast() {
  toast.success("محصول به سبد خرید شما اضافه شد", {
    duration: 6000,
    description: (
      <Link
        href={ROUTES.CART as Route}
        className="text-primary font-vazir-bold text-xs underline hover:opacity-80"
      >
        برای رفتن به سبد خرید روی این متن کلیک کنید
      </Link>
    ),
  });
}
