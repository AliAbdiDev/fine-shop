"use client";

import * as React from "react";

import { isUndefined } from "@sindresorhus/is";

import { BREAKPOINTS } from "@/core/constants/misc";
import { useIsMobile } from "@/core/hooks/use-mobile";

type ResponsiveSwitchProps = {
  mobile: React.ReactNode;
  desktop: React.ReactNode;
  fallback?: React.ReactNode;
  breakpoint?: number;
};

/**
 * Higher-level responsive view switcher that renders distinct mobile or desktop
 * subtrees based on the viewport breakpoint, preventing duplicate form/state mounts.
 */
export function ResponsiveSwitch({
  mobile,
  desktop,
  fallback = null,
  breakpoint = BREAKPOINTS.md,
}: ResponsiveSwitchProps) {
  const isMobile = useIsMobile(breakpoint);

  if (isUndefined(isMobile)) return <>{fallback}</>;

  return <>{isMobile ? mobile : desktop}</>;
}
