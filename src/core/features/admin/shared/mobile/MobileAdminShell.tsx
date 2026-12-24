"use client";

import { StoreIcon } from "lucide-react";

import { PanelBreadcrumb } from "@/core/components/custom/layout/PanelBreadcrumb";
import { ButtonLink } from "@/core/components/ui/button";
import { ROUTES } from "@/core/constants/misc";

import { MobileBottomNav } from "./MobileBottomNav";

/**
 * Sticky top header rendered only below `md` for mobile admin navigation.
 */
export function MobileAdminHeader() {
  return (
    <header className="border-border bg-background/95 sticky top-0 z-20 flex items-center justify-between gap-2 border-b px-3 py-2.5 backdrop-blur-md tablet:hidden">
      <PanelBreadcrumb className="min-w-0" />

      <ButtonLink
        href={ROUTES.HOME}
        variant="outline"
        size="sm"
        className="min-h-11 shrink-0 px-3 text-xs"
      >
        <StoreIcon className="size-4" aria-hidden="true" />
        <span>فروشگاه</span>
      </ButtonLink>
    </header>
  );
}

/**
 * Mobile bottom navigation wrapper hidden from `md` upwards.
 */
export function MobileAdminNav() {
  return (
    <div className="tablet:hidden">
      <MobileBottomNav />
    </div>
  );
}
