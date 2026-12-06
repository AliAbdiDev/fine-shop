"use client";

import { SidebarTrigger } from "@/core/components/ui/sidebar";
import { cn } from "@/core/utils/helpers";

import { PanelBreadcrumb } from "./PanelBreadcrumb";

export function FloatingHeader() {
  return (
    <header className="sticky top-0 z-20 mx-4 mt-3 mb-2">
      <nav
        aria-label="Breadcrumb"
        className={cn(
          "border-border bg-background/80 flex items-center gap-1.5 rounded-sm border px-4 py-2.5",
          "shadow-xs backdrop-blur-md",
        )}
      >
        <SidebarTrigger className="-ms-1" />

        <PanelBreadcrumb />
      </nav>
    </header>
  );
}
