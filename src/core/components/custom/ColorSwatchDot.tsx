"use client";

import { resolveColorSwatch } from "@/core/utils/color-palette";
import { cn } from "@/core/utils/helpers";

export type ColorSwatchDotProps = {
  label: string;
  value: string;
  size?: "xs" | "sm";
};

/**
 * Small circular color swatch indicator for color attributes.
 */
export function ColorSwatchDot({
  label,
  value,
  size = "sm",
}: ColorSwatchDotProps) {
  const swatch = resolveColorSwatch(label, value);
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
