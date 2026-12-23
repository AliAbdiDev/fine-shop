import type {
    ProductAttributeValueResponse,
    ProductDetailResponse,
    ProductVariantResponse,
} from "@/core/contracts/product";
import type { EntityId } from "@/core/types/entities.types";
import { safeCalculateDiscountPercent } from "@/core/utils/calculate";

export type ProcessedAttribute = {
    key: string;
    label: string;
    isColor: boolean;
    values: ProductAttributeValueResponse[];
};

export type VariantPricing = {
    basePrice: number | null;
    discountedPrice: number | null;
    hasBasePrice: boolean;
    hasDiscount: boolean;
    finalPrice: number | null;
    discountPercent: number;
};

/* ------------------------- variant ------------------------- */
export function pickDefaultVariant(
    variants?: ProductVariantResponse[],
): ProductVariantResponse | null {
    return variants?.find((v) => v.stock > 0) ?? variants?.[0] ?? null;
}

export function findVariantByAttributes(
    variants: ProductVariantResponse[] | undefined,
    selected: Record<string, string>,
): ProductVariantResponse | null {
    if (!variants?.length) return null;
    return (
        variants.find((v) =>
            Object.entries(selected).every(([k, val]) => v.attributes?.[k] === val),
        ) ?? null
    );
}

/* ------------------------- attributes ------------------------- */
export function processAttributes(
    attributeList: ProductDetailResponse["attributeList"] | undefined,
): ProcessedAttribute[] {
    if (!attributeList) return [];
    return attributeList.map((attr, idx) => {
        const key = attr.key || `attr-${idx}`;
        const label = attr.label || key;
        return {
            key,
            label,
            isColor: key.toLowerCase() === "color",
            values: attr.values ?? [],
        };
    });
}

/* ------------------------- images ------------------------- */
export function normalizeProductImages(
    images: ProductDetailResponse["images"] | undefined,
): string[] {
    if (!images) return [];
    if (Array.isArray(images)) {
        return images
            .map((img) => (typeof img === "object" && img && "url" in img ? img.url : ""))
            .filter(Boolean);
    }
    const legacy = images as unknown as { main?: string; gallery?: string[] };
    return [legacy?.main, ...(legacy?.gallery ?? [])].filter(Boolean) as string[];
}

/* ------------------------- pricing ------------------------- */
export function computeVariantPricing(
    variant: ProductVariantResponse | null,
): VariantPricing {
    const basePrice = variant?.basePrice ?? null;
    const discountedPrice = variant?.discountedPrice ?? null;

    const hasBasePrice = basePrice != null && basePrice > 0;
    const hasDiscount =
        hasBasePrice &&
        discountedPrice != null &&
        discountedPrice > 0 &&
        discountedPrice < basePrice;

    const finalPrice = hasDiscount ? discountedPrice : basePrice;
    const discountResult =
        hasDiscount && basePrice != null && finalPrice != null
            ? safeCalculateDiscountPercent(basePrice, finalPrice)
            : null;

    return {
        basePrice,
        discountedPrice,
        hasBasePrice,
        hasDiscount,
        finalPrice,
        discountPercent: discountResult?.success ? discountResult.data : 0,
    };
}

/* ------------------------- cart ------------------------- */
export function buildCartItemId(
    productId: EntityId,
    variant: ProductVariantResponse | null,
    selectedAttrs: Record<string, string>,
): string {
    if (variant) return `${productId}-v${variant.id}`;
    const suffix = Object.entries(selectedAttrs)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}:${v}`)
        .join("-");
    return suffix ? `${productId}-${suffix}` : String(productId);
}