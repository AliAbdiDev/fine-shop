import { type ColorSelectOption } from "@/core/components/custom/ColorSelectGroup";
import { type EntityId } from "@/core/types/entities.types";

export interface RawColorAttribute {
  id: EntityId;
  name: string;
  slug: string;
}

type ColorShades = readonly [
  lightest: string,
  light: string,
  base: string,
  dark: string,
];

interface ColorPaletteEntry {
  label: string;
  shades: ColorShades;
  needsBorder?: boolean;
}

const FALLBACK_BLUE_HEX = "#3b82f6";

const COLOR_PALETTE = {
  green: {
    label: "سبز",
    shades: ["#bbf7d0", "#4ade80", "#22c55e", "#15803d"],
  },
  emerald: {
    label: "سبز زمردی",
    shades: ["#a7f3d0", "#34d399", "#10b981", "#047857"],
  },
  mint: {
    label: "سبز نعنایی",
    shades: ["#d8f8ec", "#96ebd0", "#4fd1aa", "#1fa37e"],
  },
  olive: {
    label: "زیتونی",
    shades: ["#e6eccf", "#c2d18c", "#8ea34b", "#5c6e29"],
  },
  teal: {
    label: "سبز آبی",
    shades: ["#99f6e4", "#2dd4bf", "#14b8a6", "#0f766e"],
  },
  blue: {
    label: "آبی",
    shades: ["#bfdbfe", "#60a5fa", "#3b82f6", "#1d4ed8"],
  },
  sky: {
    label: "آبی آسمانی",
    shades: ["#e0f2fe", "#7dd3fc", "#38bdf8", "#0284c7"],
  },
  cyan: {
    label: "فیروزه‌ای",
    shades: ["#cffafe", "#67e8f9", "#06b6d4", "#0e7490"],
  },
  navy: {
    label: "سرمه‌ای",
    shades: ["#647fb3", "#3d5991", "#1e3a6e", "#11244a"],
  },
  indigo: {
    label: "نیلی",
    shades: ["#c7d2fe", "#818cf8", "#4f46e5", "#3730a3"],
  },
  red: {
    label: "قرمز",
    shades: ["#fecaca", "#f87171", "#ef4444", "#b91c1c"],
  },
  crimson: {
    label: "زرشکی",
    shades: ["#eb889c", "#cf3c5c", "#9f1239", "#6e0c27"],
  },
  burgundy: {
    label: "عنابی",
    shades: ["#d99ca8", "#ad5365", "#802236", "#591322"],
  },
  coral: {
    label: "مرجانی",
    shades: ["#ffd6cc", "#ffa08a", "#ff6f59", "#d94836"],
  },
  pink: {
    label: "صورتی",
    shades: ["#fce7f3", "#f9a8d4", "#f472b6", "#db2777"],
  },
  rose: {
    label: "رزگلد",
    shades: ["#f9e4df", "#e8bfb5", "#d4978a", "#b37265"],
  },
  magenta: {
    label: "سرخابی",
    shades: ["#f5d0fe", "#e879f9", "#d946ef", "#a21caf"],
  },
  purple: {
    label: "بنفش",
    shades: ["#e9d5ff", "#c084fc", "#9333ea", "#6b21a8"],
  },
  violet: {
    label: "یاسی",
    shades: ["#ede9fe", "#d4c5fc", "#b59cf7", "#8b6ce0"],
  },
  orange: {
    label: "نارنجی",
    shades: ["#fed7aa", "#fb923c", "#f97316", "#c2410c"],
  },
  peach: {
    label: "هلویی",
    shades: ["#ffebd9", "#ffd0ad", "#ffae7a", "#e88450"],
  },
  yellow: {
    label: "زرد",
    shades: ["#fef9c3", "#fef08a", "#facc15", "#eab308"],
  },
  gold: {
    label: "طلایی",
    shades: ["#fef3c7", "#f7d56b", "#d9a520", "#a6790a"],
  },
  brown: {
    label: "قهوه‌ای",
    shades: ["#dec2ad", "#b5835a", "#7c4d2b", "#4e2c15"],
  },
  camel: {
    label: "شتری",
    shades: ["#f0dfc8", "#ddb98e", "#c19159", "#966835"],
  },
  beige: {
    label: "بژ",
    shades: ["#f5efe6", "#e8dcc8", "#d5c0a0", "#b59a74"],
    needsBorder: true,
  },
  cream: {
    label: "کرم",
    shades: ["#fffdf5", "#fbf3db", "#f2e2b8", "#dec58c"],
    needsBorder: true,
  },
  khaki: {
    label: "خاکی",
    shades: ["#ece7d1", "#d4cba3", "#b5a875", "#8a7d4b"],
  },
  white: {
    label: "سفید",
    shades: ["#ffffff", "#f8f9fa", "#eceff2", "#dce1e7"],
    needsBorder: true,
  },
  silver: {
    label: "نقره‌ای",
    shades: ["#f4f5f7", "#dce0e5", "#b8c0ca", "#8c96a4"],
    needsBorder: true,
  },
  gray: {
    label: "طوسی",
    shades: ["#e4e4e7", "#bdbdc4", "#8e8e98", "#5c5c66"],
  },
  charcoal: {
    label: "ذغالی",
    shades: ["#767680", "#55555e", "#36363d", "#1c1c21"],
  },
  black: {
    label: "مشکی",
    shades: ["#48484f", "#303036", "#1a1a1e", "#08080a"],
  },
  multicolor: {
    label: "چندرنگ",
    shades: ["#ef4444", "#f59e0b", "#10b981", "#3b82f6"],
  },
} as const satisfies Record<string, ColorPaletteEntry>;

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
  multi: "multicolor",
  colorful: "multicolor",
  آبی: "blue",
  زرد: "yellow",
  سبز: "green",
  سفید: "white",
  قرمز: "red",
  مشکی: "black",
  قهوه‌ای: "brown",
  خاکستری: "gray",
  طوسی: "gray",
  ذغالی: "charcoal",
  نارنجی: "orange",
  بنفش: "purple",
  صورتی: "pink",
  سرمه‌ای: "navy",
  بژ: "beige",
  کرم: "cream",
  طلایی: "gold",
  نقره‌ای: "silver",
  چندرنگ: "multicolor",
};

function normalizeColorKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s_]+/g, "-");
}

function findPaletteEntry(
  rawName: string,
  rawSlug: string,
): ColorPaletteEntry | undefined {
  const paletteMap = COLOR_PALETTE as Record<string, ColorPaletteEntry>;

  for (const candidate of [rawName, rawSlug]) {
    if (!candidate) continue;
    const normalized = normalizeColorKey(candidate);
    const key = COLOR_ALIASES[normalized] ?? normalized;
    const entry = paletteMap[key];
    if (entry) return entry;
  }

  return undefined;
}

const COLOR_ATTR_KEYS = new Set(["color", "colors", "colour", "colours", "رنگ", "رنگها"]);

/**
 * Checks whether an attribute key or label represents a color attribute.
 */
export function isColorAttribute(
  key?: string | null,
  label?: string | null,
): boolean {
  for (const candidate of [key, label]) {
    if (!candidate) continue;
    const normalized = candidate
      .trim()
      .toLowerCase()
      .replace(/[\s\u200c_-]+/g, "");
    if (COLOR_ATTR_KEYS.has(normalized)) return true;
  }
  return false;
}

/**
 * Resolves a CSS background and border hint for a color option name or value.
 */
export function resolveColorSwatch(
  rawName: string,
  rawSlug = "",
): { background: string; needsBorder?: boolean } | null {
  const entry = findPaletteEntry(rawName, rawSlug);
  if (entry) {
    const background =
      rawSlug === "multicolor" || entry.label === "چندرنگ"
        ? `conic-gradient(${entry.shades.join(", ")})`
        : entry.shades[2];
    return { background, needsBorder: entry.needsBorder };
  }

  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(rawSlug.trim())) {
    return { background: rawSlug.trim(), needsBorder: true };
  }

  return null;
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
