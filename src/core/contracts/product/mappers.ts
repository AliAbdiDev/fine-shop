import is from "@sindresorhus/is";

import {
    safeCalculateDiscount,
    safeCalculateDiscountPercent,
} from "@/core/utils/calculate";
import { isFile, toFormData } from "@/core/utils/helpers";

import { type ProductFormValues } from "./schema";
import {
    type CreateProductVariantPayload,
    type ProductDetailResponse,
    type ProductImageResponse,
    type ProductPayload,
    type UpdateProductPayload,
    type UpdateProductVariantPayload,
} from "./types";

export type MapProductDetailToFormOptions = {
    colors?: Array<{ id?: number; value: string }>;
    categories?: Array<{ label: unknown; value: string }>;
};

function resolveCategoryId(
    rawCategory: string,
    rawLabel: string | undefined,
    categories?: MapProductDetailToFormOptions["categories"],
): string {
    const num = Number(rawCategory);
    if (rawCategory !== "" && Number.isInteger(num) && num > 0) {
        return rawCategory;
    }

    if (categories?.length) {
        const matched = categories.find(
            (item) =>
                typeof item.label === "string" &&
                (item.label === rawCategory ||
                    (rawLabel !== undefined && item.label === rawLabel)),
        );
        if (matched) return matched.value;
    }

    return rawCategory;
}

export function productDetailToForm(
    res: ProductDetailResponse,
    options?: MapProductDetailToFormOptions,
): ProductFormValues {
    const colorIdByValue = new Map<string, number>();
    for (const color of options?.colors ?? []) {
        if (!is.undefined(color.id)) {
            colorIdByValue.set(color.value, color.id);
        }
    }

    return {
        title: res.title,
        category: resolveCategoryId(
            res.category,
            res.categoryLabel,
            options?.categories,
        ),
        categoryLabel: res.categoryLabel,
        isAvailable: res.isAvailable,
        description: res.description,
        images: res.images.map((img) => ({
            id: img.id,
            url: img.url,
            alt: img.alt,
        })),
        attributeList: res.attributeList.map((attr) => ({
            key: attr.key,
            label: attr.label,
            values: attr.values.map((val) => ({
                label: val.label,
                value: val.value,
            })),
        })),
        colorList: res.colorList.map((color) => ({
            id: colorIdByValue.get(color.value),
            label: color.label,
            value: color.value,
            hex: color.hex,
        })),
        variants: res.variants.map((variant) => {
            const basePrice = Number(variant.basePrice ?? 0);
            const hasDiscountedPrice = variant.discountedPrice != null;
            const discountedPrice = hasDiscountedPrice
                ? Number(variant.discountedPrice)
                : NaN;
            const safeBasePrice = Number.isFinite(basePrice) ? basePrice : 0;
            const percentResult =
                safeBasePrice > 0 &&
                    hasDiscountedPrice &&
                    Number.isFinite(discountedPrice) &&
                    discountedPrice >= 0 &&
                    discountedPrice < safeBasePrice
                    ? safeCalculateDiscountPercent(safeBasePrice, discountedPrice)
                    : null;

            return {
                id: variant.id,
                basePrice: safeBasePrice,
                discountPercent:
                    percentResult?.success && percentResult.data > 0
                        ? percentResult.data
                        : undefined,
                stock: Number(variant.stock ?? 0),
                color: variant.color?.value
                    ? colorIdByValue.get(variant.color.value)
                    : undefined,
                attributes: variant.attributes ?? {},
            };
        }),
    };
}

export type MapProductFormPayloadOptions = {
    images?: Array<string>;
};

function variantToPayload(
    variant: ProductFormValues["variants"][number],
    allowedAttributeKeys: Set<string>,
): CreateProductVariantPayload {
    const basePriceNum = Number(variant.basePrice ?? 0);
    const safeBasePrice = Number.isFinite(basePriceNum) ? basePriceNum : 0;
    const percentNum = Number(variant.discountPercent);
    const discountResult =
        safeBasePrice > 0 &&
            Number.isFinite(percentNum) &&
            Number.isInteger(percentNum) &&
            percentNum >= 1 &&
            percentNum <= 100
            ? safeCalculateDiscount(safeBasePrice, percentNum)
            : null;
    const finalDiscountedPrice =
        discountResult?.success &&
            discountResult.data.finalPrice >= 0 &&
            discountResult.data.finalPrice < safeBasePrice
            ? String(discountResult.data.finalPrice)
            : null;
    const cleanAttributes = Object.fromEntries(
        Object.entries(variant.attributes ?? {}).filter(
            ([key, val]) => !is.emptyString(val) && allowedAttributeKeys.has(key),
        ),
    );

    return {
        basePrice: String(safeBasePrice),
        discountedPrice: finalDiscountedPrice,
        stock: Number(variant.stock ?? 0),
        attributes: cleanAttributes,
        color: variant.color ?? null,
    };
}

function buildBasePayload(values: ProductFormValues) {
    return {
        title: values.title,
        description: is.undefined(values.description) ? "" : values.description,
        category: Number(values.category),
        isAvailable: values.isAvailable,
    };
}

export function productFormToCreatePayload(
    values: ProductFormValues,
    options?: MapProductFormPayloadOptions,
): ProductPayload {
    const allowedKeys = new Set(
        (values.attributeList ?? []).map((att) => att.key),
    );

    return {
        ...buildBasePayload(values),
        images: is.undefined(options?.images) ? [] : options.images,
        variants: values.variants.map((variant) =>
            variantToPayload(variant, allowedKeys),
        ),
    };
}

export function productFormToUpdatePayload(
    values: ProductFormValues,
    _options?: MapProductFormPayloadOptions,
): UpdateProductPayload {
    const allowedKeys = new Set(
        (values.attributeList ?? []).map((att) => att.key),
    );

    return {
        ...buildBasePayload(values),
        variants: values.variants.map((variant): UpdateProductVariantPayload => {
            const base = variantToPayload(variant, allowedKeys);
            return is.undefined(variant.id) ? base : { ...base, id: variant.id };
        }),
    };
}

export type ProductImageChanges = {
    newFiles: Array<File>;
    removeImageIds: Array<number>;
};

export function isExistingProductImage(
    item: unknown,
): item is ProductImageResponse {
    return (
        !isFile(item) &&
        is.object(item) &&
        "id" in item &&
        is.number(item.id) &&
        Number.isInteger(item.id) &&
        is.positiveNumber(item.id)
    );
}

export function extractProductImageChanges(
    initialImages?: ReadonlyArray<ProductImageResponse>,
    currentImages?: ReadonlyArray<unknown>,
): ProductImageChanges {
    const keptIds = new Set<number>();
    const newFiles: Array<File> = [];

    for (const item of currentImages ?? []) {
        if (isFile(item)) {
            newFiles.push(item);
        } else if (isExistingProductImage(item)) {
            keptIds.add(item.id);
        }
    }

    const removedIdSet = new Set<number>();
    for (const img of initialImages ?? []) {
        if (isExistingProductImage(img) && !keptIds.has(img.id)) {
            removedIdSet.add(img.id);
        }
    }

    return {
        newFiles,
        removeImageIds: Array.from(removedIdSet),
    };
}

export function buildProductImagesFormData(
    changes: ProductImageChanges,
): FormData | null {
    if (is.emptyArray(changes.newFiles) && is.emptyArray(changes.removeImageIds)) {
        return null;
    }

    return toFormData(
        {
            images: changes.newFiles,
            removeImageIds: is.emptyArray(changes.removeImageIds)
                ? undefined
                : changes.removeImageIds,
        },
        { fileKeys: ["images"], jsonKeys: ["removeImageIds"] },
    );
}
