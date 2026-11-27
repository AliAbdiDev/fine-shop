/* ─────────────────────────────────────────────
   Color helpers
   ───────────────────────────────────────────── */

export const COLOR_HEX: Record<string, string> = {
    black: "#000000",
    brown: "#8B4513",
    red: "#FF0000",
    yellow: "#FFD700",
    blue: "#0000FF",
    green: "#008000",
    white: "#FFFFFF",
    gray: "#808080",
    grey: "#808080",
    orange: "#FFA500",
    purple: "#800080",
    pink: "#FFC0CB",
    navy: "#000080",
    beige: "#F5F5DC",
    gold: "#FFD700",
    silver: "#C0C0C0",
    آبی: "#0000FF",
    زرد: "#FFD700",
    سبز: "#008000",
    سفید: "#FFFFFF",
    قرمز: "#FF0000",
    مشکی: "#000000",
    قهوه‌ای: "#8B4513",
    خاکستری: "#808080",
    نارنجی: "#FFA500",
    بنفش: "#800080",
    صورتی: "#FFC0CB",
    سرمه‌ای: "#000080",
    بژ: "#F5F5DC",
    طلایی: "#FFD700",
    نقره‌ای: "#C0C0C0",
};

export const COLOR_NAME_FA: Record<string, string> = {
    black: "مشکی",
    brown: "قهوه‌ای",
    red: "قرمز",
    yellow: "زرد",
    blue: "آبی",
    green: "سبز",
    white: "سفید",
    gray: "خاکستری",
    grey: "خاکستری",
    orange: "نارنجی",
    purple: "بنفش",
    pink: "صورتی",
    navy: "سرمه‌ای",
    beige: "بژ",
    gold: "طلایی",
    silver: "نقره‌ای",
};

export const getColorHex = (v: string): string =>
    COLOR_HEX[v] ?? COLOR_HEX[v?.toLowerCase?.()] ?? "#cccccc";

export const getColorName = (v: string): string =>
    COLOR_NAME_FA[v] ?? COLOR_NAME_FA[v?.toLowerCase?.()] ?? v;

/* ─────────────────────────────────────────────
   Types
   ───────────────────────────────────────────── */

/** هر آیتم می‌تونه رشته باشه یا {name, slug, count} */
export type RawAttrValue =
    | string
    | number
    | {
        name?: string;
        label?: string;
        slug?: string;
        value?: string;
        count?: number;
    };

export interface AttributeGroup {
    key: string;
    values: RawAttrValue[];
}

/* ─────────────────────────────────────────────
   Robust extractors
   ───────────────────────────────────────────── */

/** اگر data آبجکت wrapper بود، آرایه‌ی واقعی رو بیرون می‌کشه */
export function extractAttributeArray(input: unknown): AttributeGroup[] {
    if (Array.isArray(input)) return input as AttributeGroup[];
    if (input && typeof input === "object") {
        const obj = input as Record<string, unknown>;
        for (const key of ["data", "results", "attributes", "items", "list"]) {
            if (Array.isArray(obj[key])) return obj[key] as AttributeGroup[];
        }
    }
    return [];
}

/** مقدار خام رو به {name, slug, count} تبدیل می‌کنه */
export function normalizeValue(raw: RawAttrValue): {
    name: string;
    slug: string;
    count?: number;
} {
    if (raw == null) return { name: "", slug: "" };
    if (typeof raw === "string" || typeof raw === "number") {
        const v = String(raw);
        return { name: v, slug: v };
    }
    const name = raw.name ?? raw.label ?? raw.value ?? raw.slug ?? "";
    const slug = raw.slug ?? raw.value ?? raw.name ?? raw.label ?? "";
    return { name, slug, count: raw.count };
}

/** مقایسه‌ی کلیدها: فارسی/انگلیسی/سینونیم */
export function matchKey(a: string, b: string): boolean {
    const norm = (s: string) =>
        s
            .toLowerCase()
            .replace(/[\s\u200c_\\-]+/g, "")
            .trim();
    return norm(a) === norm(b);
}

export function pickValues(
    attributes: AttributeGroup[],
    ...aliases: string[]
): RawAttrValue[] {
    const group = attributes.find((a) =>
        aliases.some((alias) => matchKey(a.key, alias)),
    );
    return Array.isArray(group?.values) ? group!.values : [];
}