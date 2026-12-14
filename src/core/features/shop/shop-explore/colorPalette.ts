import { type ColorSelectOption } from "@/core/components/custom/ColorSelectGroup";
import { COLOR_PALETTE, FALLBACK_COLOR, type ColorPaletteEntry } from "@/core/constants/product-attribute-colors";
import { type EntityId } from "@/core/types/entities.types";

export interface RawColorAttribute {
  id: EntityId;
  name: string;
  slug: string;
}

const COLOR_ALIASES: Record<string, keyof typeof COLOR_PALETTE> = {
  grey: "gray",
  "light-gray": "silver",
  "light-grey": "silver",
  "dark-gray": "charcoal",
  "dark-grey": "charcoal",
  "dark-blue": "navy",
  "navy-blue": "navy",
  "light-blue": "sky",
  "sky-blue": "sky",
  turquoise: "cyan",
  aqua: "cyan",
  "dark-green": "emerald",
  "light-green": "mint",
  lime: "green",
  maroon: "burgundy",
  wine: "burgundy",
  "dark-red": "crimson",
  lavender: "violet",
  lilac: "violet",
  fuchsia: "magenta",
  amber: "gold",
  mustard: "yellow",
  tan: "beige",
  sand: "beige",
  ivory: "cream",
  "off-white": "white",
  chocolate: "brown",
  coffee: "brown",

};

/**
 * Looks up a palette entry by color name or slug.
 */
export function findPaletteEntry(
  rawName: string,
  rawSlug = "",
): ColorPaletteEntry | undefined {

  for (const candidate of [rawName, rawSlug]) {
    if (!candidate) continue;

    const normalized = candidate.trim().toLowerCase().replace(/[\s_]+/g, "-");;
    const key = COLOR_ALIASES[normalized] ?? normalized;
    const entry = COLOR_PALETTE[key];

    if (entry) return entry;
  }

  return undefined;
}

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
        value: FALLBACK_COLOR,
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
