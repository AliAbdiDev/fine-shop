"use client";

import { StoreIcon } from "lucide-react";

import { PanelBreadcrumb } from "@/core/components/custom/layout/PanelBreadcrumb";
import { ButtonLink } from "@/core/components/ui/button";
import { ROUTES } from "@/core/constants/misc";

import { MobileBottomNav } from "./MobileBottomNav";

/**
 * Isolated mobile shell for the seller panel with natural document scrolling
 * and bottom navigation.
 */
export function MobileAdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-admin-mobile="true"
      className="bg-background flex min-h-dvh w-full flex-col"
    >
      <header className="border-border bg-background/95 sticky top-0 z-20 flex items-center justify-between gap-2 border-b px-3 py-2.5 backdrop-blur-md">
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

      <main className="w-full flex-1 px-3 py-4 pb-24">{children}</main>

      <MobileBottomNav />
    </div>
  );
}
