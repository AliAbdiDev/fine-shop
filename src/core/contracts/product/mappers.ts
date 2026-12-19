import is from "@sindresorhus/is";

import { type ProductFormValues } from "./schema";
import {
    type CreateProductVariantPayload,
    type ProductDetailResponse,
    type ProductPayload,
    type UpdateProductPayload,
    type UpdateProductVariantPayload,
} from "./types";

export type MapProductDetailToFormOptions = {
    colors?: Array<{ id?: number; value: string }>;
};

export function mapProductDetailToForm(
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
        category: res.category,
        categoryLabel: res.categoryLabel,
        isAvailable: res.isAvailable,
        description: res.description,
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
            const discountedPrice = Number(variant.discountedPrice ?? 0);

            return {
                id: variant.id,
                basePrice: Number.isFinite(basePrice) ? basePrice : 0,
                discountedPrice:
                    Number.isFinite(discountedPrice) && discountedPrice > 0
                        ? discountedPrice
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

function mapVariantToPayload(
    variant: ProductFormValues["variants"][number],
    allowedAttributeKeys: Set<string>,
): CreateProductVariantPayload {
    const discountNum = Number(variant.discountedPrice);
    const cleanAttributes = Object.fromEntries(
        Object.entries(variant.attributes ?? {}).filter(
            ([key, val]) => !is.emptyString(val) && allowedAttributeKeys.has(key),
        ),
    );

    return {
        basePrice: String(Number(variant.basePrice ?? 0)),
        discountedPrice: String(
            Number.isFinite(discountNum) && discountNum > 0 ? discountNum : 0,
        ),
        stock: Number(variant.stock ?? 0),
        attributes: cleanAttributes,
        color: variant.color ?? 0,
    };
}

function buildBasePayload(
    values: ProductFormValues,
    options?: MapProductFormPayloadOptions,
) {
    return {
        title: values.title,
        description: is.undefined(values.description) ? "" : values.description,
        category: Number(values.category),
        images: is.undefined(options?.images) ? [] : options.images,
        isAvailable: values.isAvailable,
    };
}

export function mapProductFormToCreatePayload(
    values: ProductFormValues,
    options?: MapProductFormPayloadOptions,
): ProductPayload {
    const allowedKeys = new Set(
        (values.attributeList ?? []).map((att) => att.key),
    );

    return {
        ...buildBasePayload(values, options),
        variants: values.variants.map((variant) =>
            mapVariantToPayload(variant, allowedKeys),
        ),
    };
}

export function mapProductFormToUpdatePayload(
    values: ProductFormValues,
    options?: MapProductFormPayloadOptions,
): UpdateProductPayload {
    const allowedKeys = new Set(
        (values.attributeList ?? []).map((att) => att.key),
    );

    return {
        ...buildBasePayload(values, options),
        variants: values.variants.map((variant): UpdateProductVariantPayload => {
            const base = mapVariantToPayload(variant, allowedKeys);
            return is.undefined(variant.id) ? base : { ...base, id: variant.id };
        }),
    };
}
