import { z } from "zod";

import {
    type ProductColor,
} from "@/core/types/entities.types";
import { maxCharacter, stringSchema } from "@/core/validation-schema/misc";


export const MAX_PRODUCT_ATTRIBUTES = 4;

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
        title: maxCharacter(),
        category: maxCharacter(),
        categoryLabel: stringSchema.optional(),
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

export type ProductTypeSchema = z.infer<typeof productSchema>;

