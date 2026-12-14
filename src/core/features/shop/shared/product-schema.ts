import { z } from "zod";

import {
    type ImageWithFile,
    type ProductColor,
} from "@/core/types/entities.types";

import { imageFile, maxCharacter, stringSchema } from "../../../validation-schema/misc";

export const MAX_PRODUCT_ATTRIBUTES = 4;

const productImageItemSchema = z.union(
    [
        z.object(
            {
                url: z.url("لطفا تصویری معتبر آپلود کنید"),
                alt: stringSchema,
            },
            "لطفا تصویری معتبر آپلود کنید",
        ),
        imageFile,
    ],
    "لطفا تصویری را آپلود کنید",
) satisfies z.ZodType<ImageWithFile>;

const productImagesArraySchema = z.array(
    productImageItemSchema,
    "لطفا تصویری معتبر آپلود کنید",
);

const productColorSchema = z.object({
    id: z.number().optional(),
    label: maxCharacter(),
    value: maxCharacter(),
    hex: stringSchema,
}) satisfies z.ZodType<ProductColor>;

export const productVariantSchema = z.object({
    id: z.number().optional(),
    basePrice: z.union([z.number(), z.string()]).optional(),
    discountedPrice: z.union([z.number(), z.string()]).optional(),
    stock: z.union([z.number(), z.string()]).optional(),
    color: z.number().optional(),
    attributes: z.record(z.string(), z.string()),
});

export const productSchema = z
    .object({
        name: maxCharacter(),
        category: maxCharacter(),
        categoryLabel: stringSchema.optional(),
        images: productImagesArraySchema
            .min(1, "لطفا تصویری را آپلود کنید")
            .max(8, "حداکثر تعداد مجاز اپلود 8 تصویر است"),
        isAvailable: z.boolean(),
        description: maxCharacter(5000).optional(),
        attributeList: z
            .array(
                z.object({
                    key: stringSchema,
                    label: stringSchema,
                    values: z
                        .array(
                            z.object({
                                label: maxCharacter(),
                                value: maxCharacter(),
                            }),
                        )
                        .min(1, "حداقل یک مقدار برای ویژگی انتخاب کنید"),
                }),
            )
            .max(
                MAX_PRODUCT_ATTRIBUTES,
                "حداکثر ۴ ویژگی داینامیک برای هر محصول مجاز است",
            )
            .optional(),
        colorList: z.array(productColorSchema).optional(),
        variants: z.array(productVariantSchema),
        stock: z.number().optional(),
    });
