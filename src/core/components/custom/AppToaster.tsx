"use client";

import { usePathname } from "next/navigation";

import { Toaster } from "sonner";

import { BREAKPOINTS } from "@/core/constants/breakpoints";
import { ROUTES } from "@/core/constants/misc";
import { useIsMobile } from "@/core/hooks/use-mobile";

/**
 * Places toast notifications at top-center only on mobile admin routes so they
 * do not overlap the bottom navigation bar or form actions.
 */
export function AppToaster() {
  const pathname = usePathname();
  const isMobile = useIsMobile(BREAKPOINTS.tablet);
  const isAdminMobile = Boolean(
    isMobile && pathname?.startsWith(ROUTES.ADMIN),
  );

  return (
    <Toaster
      richColors
      position={isAdminMobile ? "top-center" : "bottom-center"}
      closeButton
      dir="rtl"
      swipeDirections={["bottom", "left", "right", "top"]}
    />
  );
}
