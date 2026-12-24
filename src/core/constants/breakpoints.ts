import breakpointsConfig from "./breakpoints.json" with { type: "json" };

/**
 * Single source of truth for responsive pixel thresholds across JS, hooks,
 * third-party widgets (e.g. Swiper), and generated Tailwind CSS v4 tokens.
 *
 * Edit `src/core/constants/breakpoints.json` and run `pnpm breakpoints-sync`
 * instead of modifying values here or in CSS.
 */
export const BREAKPOINTS = breakpointsConfig.breakpoints;

export type BreakpointKey = keyof typeof BREAKPOINTS;

export type ViewportTier = "mobile" | BreakpointKey;

export const DEFAULT_MOBILE_BREAKPOINT_KEY: BreakpointKey =
  breakpointsConfig.defaultMobile as BreakpointKey;

export const DEFAULT_MOBILE_BREAKPOINT: number =
  BREAKPOINTS[DEFAULT_MOBILE_BREAKPOINT_KEY];

/**
 * Returns a CSS `max-width` media query matching viewports strictly below
 * `breakpointPx`, using a 0.02px offset to prevent gaps at fractional DPR zoom.
 */
export function getMaxWidthQuery(breakpointPx: number): string {
  return `(max-width: ${breakpointPx - 0.02}px)`;
}

/**
 * Returns a CSS `min-width` media query matching viewports at or above
 * `breakpointPx`.
 */
export function getMinWidthQuery(breakpointPx: number): string {
  return `(min-width: ${breakpointPx}px)`;
}

/**
 * Returns a media query string for a named semantic breakpoint key.
 */
export function getBreakpointQuery(
  key: BreakpointKey,
  mode: "min" | "max" = "min",
): string {
  const px = BREAKPOINTS[key];
  return mode === "min" ? getMinWidthQuery(px) : getMaxWidthQuery(px);
}
