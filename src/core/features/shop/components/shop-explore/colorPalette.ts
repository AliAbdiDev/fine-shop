import { type ColorSelectOption } from "@/core/components/custom/ColorSelectGroup";
import { type EntityId } from "@/core/types/entities.types";
import { findPaletteEntry } from "@/core/utils/color-palette";

export interface RawColorAttribute {
  id: EntityId;
  name: string;
  slug: string;
}

const FALLBACK_BLUE_HEX = "#3b82f6";

export function mapColorsToSwatchOptions(
  colors: RawColorAttribute[],
): ColorSelectOption[] {
  return colors.map((color) => {
    const entry = findPaletteEntry(color.name, color.slug);

    if (!entry) {
      return {
        id: color.id,
        name: color.name,
        slug: color.slug,
        value: FALLBACK_BLUE_HEX,
      };
    }

    return {
      id: color.id,
      name: entry.label,
      slug: color.slug,
      value: entry.shades,
      needsBorder: entry.needsBorder,
    };
  });
}
