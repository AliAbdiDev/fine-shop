import type { Metadata } from "next";

import { CartAuthSync } from "@/core/features/shop/shared/cart-sync";
import { SiteHeader } from "@/core/features/shop/shared/layout/header/site-header";
import { SiteFooter } from "@/core/features/shop/shared/layout/site-footer";

export const metadata: Metadata = {
  title: "فروشگاه من",
  description: "خرید آنلاین با بهترین قیمت و ارسال سریع",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <CartAuthSync />
      <SiteHeader />
      <main className="mx-auto min-h-screen w-full py-8">{children}</main>
      <SiteFooter />
    </>
  );
}
