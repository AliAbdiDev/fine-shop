"use client";

import { useEffect, useState } from "react";

import {
  DEFAULT_MOBILE_BREAKPOINT,
  getMaxWidthQuery,
} from "@/core/constants/breakpoints";

/**
 * Returns whether the viewport is strictly narrower than `breakpoint` (defaults
 * to the project's semantic `tablet` threshold from `breakpoints.json`).
 * Returns `undefined` before mount so callers can avoid SSR hydration mismatches.
 */
export function useIsMobile(
  breakpoint: number = DEFAULT_MOBILE_BREAKPOINT,
): boolean | undefined {
  const [isMobile, setIsMobile] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    const mql = window.matchMedia(getMaxWidthQuery(breakpoint));
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);

    mql.addEventListener("change", onChange);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMobile(mql.matches);

    return () => mql.removeEventListener("change", onChange);
  }, [breakpoint]);

  return isMobile;
}
