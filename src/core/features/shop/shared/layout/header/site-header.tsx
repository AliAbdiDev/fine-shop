import { Truck } from "lucide-react";

import { ResponsiveHeader } from "./ResponsiveHeader";
import { SiteHeaderNav } from "./SiteHeaderNav";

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
      <ResponsiveHeader />
      <SiteHeaderNav />
    </>
  );
}
