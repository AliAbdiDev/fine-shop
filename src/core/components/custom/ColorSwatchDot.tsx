"use client";

import { cn } from "@/core/utils/helpers";

export type ColorSwatchDotProps = {
  label: string;
  value: string;
  size?: "xs" | "sm";
};

export function resolveColorSwatch(
  rawSlug = "",
): { background: string; needsBorder?: boolean } | null {
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(rawSlug.trim())) {
    return { background: rawSlug.trim(), needsBorder: true };
  }
  return null;
}

/**
 * Small circular color swatch indicator for color attributes.
 */
export function ColorSwatchDot({ value, size = "sm" }: ColorSwatchDotProps) {
  const swatch = resolveColorSwatch(value);
  if (!swatch) return null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block shrink-0 rounded-full",
        size === "xs" ? "size-3" : "size-3.5",
        swatch.needsBorder && "ring-1 ring-black/20 ring-inset",
      )}
      style={{ background: swatch.background }}
    />
  );
}
