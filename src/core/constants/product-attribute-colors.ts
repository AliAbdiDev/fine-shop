type ColorShades = readonly [
    lightest: string,
    light: string,
    base: string,
    dark: string,
];

export interface ColorPaletteEntry {
    label: string;
    mainColor: string;
    shades: ColorShades;
    needsBorder?: boolean;
}
export const FALLBACK_COLOR = "#3b82f6";

export const COLOR_PALETTE = {
    green: {
        label: "سبز",
        mainColor: "#22c55e",
        shades: ["#bbf7d0", "#4ade80", "#22c55e", "#15803d"],
    },
    emerald: {
        label: "سبز زمردی",
        mainColor: "#10b981",
        shades: ["#a7f3d0", "#34d399", "#10b981", "#047857"],
    },
    mint: {
        label: "سبز نعنایی",
        mainColor: "#4fd1aa",
        shades: ["#d8f8ec", "#96ebd0", "#4fd1aa", "#1fa37e"],
    },
    olive: {
        label: "زیتونی",
        mainColor: "#8ea34b",
        shades: ["#e6eccf", "#c2d18c", "#8ea34b", "#5c6e29"],
    },
    teal: {
        label: "سبز آبی",
        mainColor: "#14b8a6",
        shades: ["#99f6e4", "#2dd4bf", "#14b8a6", "#0f766e"],
    },
    blue: {
        label: "آبی",
        mainColor: "#3b82f6",
        shades: ["#bfdbfe", "#60a5fa", "#3b82f6", "#1d4ed8"],
    },
    sky: {
        label: "آبی آسمانی",
        mainColor: "#38bdf8",
        shades: ["#e0f2fe", "#7dd3fc", "#38bdf8", "#0284c7"],
    },
    cyan: {
        label: "فیروزه‌ای",
        mainColor: "#06b6d4",
        shades: ["#cffafe", "#67e8f9", "#06b6d4", "#0e7490"],
    },
    navy: {
        label: "سرمه‌ای",
        mainColor: "#1e3a6e",
        shades: ["#647fb3", "#3d5991", "#1e3a6e", "#11244a"],
    },
    indigo: {
        label: "نیلی",
        mainColor: "#4f46e5",
        shades: ["#c7d2fe", "#818cf8", "#4f46e5", "#3730a3"],
    },
    red: {
        label: "قرمز",
        mainColor: "#ef4444",
        shades: ["#fecaca", "#f87171", "#ef4444", "#b91c1c"],
    },
    crimson: {
        label: "زرشکی",
        mainColor: "#9f1239",
        shades: ["#eb889c", "#cf3c5c", "#9f1239", "#6e0c27"],
    },
    burgundy: {
        label: "عنابی",
        mainColor: "#802236",
        shades: ["#d99ca8", "#ad5365", "#802236", "#591322"],
    },
    coral: {
        label: "مرجانی",
        mainColor: "#ff6f59",
        shades: ["#ffd6cc", "#ffa08a", "#ff6f59", "#d94836"],
    },
    pink: {
        label: "صورتی",
        mainColor: "#f472b6",
        shades: ["#fce7f3", "#f9a8d4", "#f472b6", "#db2777"],
    },
    rose: {
        label: "رزگلد",
        mainColor: "#d4978a",
        shades: ["#f9e4df", "#e8bfb5", "#d4978a", "#b37265"],
    },
    magenta: {
        label: "سرخابی",
        mainColor: "#d946ef",
        shades: ["#f5d0fe", "#e879f9", "#d946ef", "#a21caf"],
    },
    purple: {
        label: "بنفش",
        mainColor: "#9333ea",
        shades: ["#e9d5ff", "#c084fc", "#9333ea", "#6b21a8"],
    },
    violet: {
        label: "یاسی",
        mainColor: "#b59cf7",
        shades: ["#ede9fe", "#d4c5fc", "#b59cf7", "#8b6ce0"],
    },
    orange: {
        label: "نارنجی",
        mainColor: "#f97316",
        shades: ["#fed7aa", "#fb923c", "#f97316", "#c2410c"],
    },
    peach: {
        label: "هلویی",
        mainColor: "#ffae7a",
        shades: ["#ffebd9", "#ffd0ad", "#ffae7a", "#e88450"],
    },
    yellow: {
        label: "زرد",
        mainColor: "#facc15",
        shades: ["#fef9c3", "#fef08a", "#facc15", "#eab308"],
    },
    gold: {
        label: "طلایی",
        mainColor: "#d9a520",
        shades: ["#fef3c7", "#f7d56b", "#d9a520", "#a6790a"],
    },
    brown: {
        label: "قهوه‌ای",
        mainColor: "#7c4d2b",
        shades: ["#dec2ad", "#b5835a", "#7c4d2b", "#4e2c15"],
    },
    camel: {
        label: "شتری",
        mainColor: "#c19159",
        shades: ["#f0dfc8", "#ddb98e", "#c19159", "#966835"],
    },
    beige: {
        label: "بژ",
        mainColor: "#d5c0a0",
        shades: ["#f5efe6", "#e8dcc8", "#d5c0a0", "#b59a74"],
        needsBorder: true,
    },
    cream: {
        label: "کرم",
        mainColor: "#f2e2b8",
        shades: ["#fffdf5", "#fbf3db", "#f2e2b8", "#dec58c"],
        needsBorder: true,
    },
    khaki: {
        label: "خاکی",
        mainColor: "#b5a875",
        shades: ["#ece7d1", "#d4cba3", "#b5a875", "#8a7d4b"],
    },
    white: {
        label: "سفید",
        mainColor: "#ffffff",
        shades: ["#ffffff", "#f8f9fa", "#eceff2", "#dce1e7"],
        needsBorder: true,
    },
    silver: {
        label: "نقره‌ای",
        mainColor: "#b8c0ca",
        shades: ["#f4f5f7", "#dce0e5", "#b8c0ca", "#8c96a4"],
        needsBorder: true,
    },
    gray: {
        label: "طوسی",
        mainColor: "#8e8e98",
        shades: ["#e4e4e7", "#bdbdc4", "#8e8e98", "#5c5c66"],
    },
    charcoal: {
        label: "ذغالی",
        mainColor: "#36363d",
        shades: ["#767680", "#55555e", "#36363d", "#1c1c21"],
    },
    graphite: {
        label: "نوک مدادی",
        mainColor: "#4b5563",
        shades: ["#9ca3af", "#6b7280", "#4b5563", "#374151"],
    },
    black: {
        label: "مشکی",
        mainColor: "#1a1a1e",
        shades: ["#48484f", "#303036", "#1a1a1e", "#08080a"],
    },
} as const satisfies Record<string, ColorPaletteEntry>;

export type ColorNames = keyof typeof COLOR_PALETTE  