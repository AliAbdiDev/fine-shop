import Link from "next/link";

import { Search, Truck } from "lucide-react";

import { Logo } from "@/core/components/custom/Logos";
import { cn } from "@/core/utils/helpers";

import { ProductCommandDialog } from "./ProductCommandDialog";
import { SiteHeaderNav } from "./SiteHeaderNav";
import { UserActions } from "./UserActions";

/* ─────────────────────────────────────────────
   Shared components
   ───────────────────────────────────────────── */
function SearchBar({ className }: { className?: string }) {
  return (
    <ProductCommandDialog
      trigger={
        <button
          type="button"
          aria-label="جستجوی محصولات"
          className={cn(
            "text-muted-foreground bg-background border-border hover:bg-accent hover:text-foreground flex h-10 w-full items-center gap-2 rounded-lg border px-3 text-sm transition-colors md:w-md",
            className,
          )}
        >
          <Search className="size-4 shrink-0" />
          <span className="truncate text-start">دنبال چه چیزی می‌گردید؟</span>
        </button>
      }
    />
  );
}

/* ─────────────────────────────────────────────
   Desktop header
   ───────────────────────────────────────────── */
function DesktopHeader({ className }: { className?: string }) {
  return (
    <header className={cn("border-border bg-card border-b", className)}>
      <div className="shop-section-space mx-auto flex items-center gap-3 pt-2 pb-0 md:gap-6">
        <Link href="/" className="w-fit">
          <Logo size="lg" priority type="logo" />
        </Link>
        <SearchBar className="flex-1" />
        <UserActions showText />
      </div>
    </header>
  );
}

/* ─────────────────────────────────────────────
   Mobile header
   ───────────────────────────────────────────── */
function MobileHeader({ className }: { className?: string }) {
  return (
    <header className={cn("border-border bg-card border-b", className)}>
      <div className="shop-section-space mx-auto flex items-center gap-3 py-3">
        <Link href="/">
          <Logo size="md" priority />
        </Link>
        <UserActions showText={false} />
      </div>
      <div className="px-5 pb-3">
        <SearchBar />
      </div>
    </header>
  );
}

/* ─────────────────────────────────────────────
   Announcement bar
   ───────────────────────────────────────────── */
function AnnouncementBar() {
  return (
    <div className="bg-tertiary text-tertiary-foreground text-2xs py-2 text-center">
      <span className="inline-flex items-center gap-1.5">
        <Truck className="h-3.5 w-3.5" />
        ارسال رایگان سفارش‌های بالای ۱ میلیون تومان
      </span>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Main component (Server Component)
   ───────────────────────────────────────────── */

export function SiteHeader() {
  return (
    <>
      <AnnouncementBar />
      <DesktopHeader className="max-md:hidden" />
      <MobileHeader className="md:hidden" />
      <SiteHeaderNav />
    </>
  );
}
