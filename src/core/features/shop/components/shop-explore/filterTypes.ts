export interface FilterOption {
    id: number;
    name: string;
    slug: string;
    count?: number;
}

export interface ColorOption {
    id: number;
    name: string;
    slug: string;
    /** مقدار رنگ (hex) برای swatch */
    value: string;
}