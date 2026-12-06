import { z } from "zod";

import { type ImageWithFile } from "@/core/types/entities.types";

import { imageFile, maxCharacter, numberSchema, stringSchema } from "./misc";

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

export const productVariantSchema = z.object({
    id: z.number().optional(),
    basePrice: numberSchema.refine((v) => !Number.isNaN(v) && v >= 0, {
        message: "قیمت پایه باید عددی معتبر و غیرمنفی باشد",
    }),
    discountedPrice: numberSchema
        .refine((v) => !Number.isNaN(v) && v >= 0, {
            message: "قیمت با تخفیف باید عددی معتبر و غیرمنفی باشد",
        })
        .optional(),
    stock: numberSchema.refine(
        (v) => !Number.isNaN(v) && Number.isInteger(v) && v >= 0,
        {
            message: "تعداد موجودی باید عدد صحیح و غیرمنفی باشد",
        },
    ),
    attributes: z.record(z.string(), z.string()),
});

function buildProductSchema(requireImages: boolean) {
    return z
        .object({
            name: maxCharacter(),
            category: maxCharacter(),
            categoryLabel: stringSchema.optional(),
            images: (requireImages
                ? productImagesArraySchema.min(1, "لطفا تصویری را آپلود کنید")
                : productImagesArraySchema
            ).max(8, "حداکثر تعداد مجاز اپلود 8 تصویر است"),
            isAvailable: z.boolean(),
            description: maxCharacter(5000).optional(),
            attributeList: z
                .array(
                    z.object({
                        key: stringSchema,
                        label: stringSchema.optional(),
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
                .optional(),
            variants: z
                .array(productVariantSchema)
                .min(1, "ثبت حداقل یک ترکیب برای محصول الزامی است"),
        })
        .superRefine((data, ctx) => {
            const attributes = data.attributeList ?? [];
            const variants = data.variants ?? [];
            const hasAttributes = attributes.length > 0;

            const seenCombinations = new Set<string>();

            variants.forEach((variant, index) => {
                if (hasAttributes) {
                    const entries = Object.entries(variant.attributes).filter(
                        ([, val]) => val !== "",
                    );

                    if (entries.length === 0) {
                        ctx.addIssue({
                            code: "custom",
                            path: ["variants", index, "attributes"],
                            message: "حداقل یک ویژگی برای این ترکیب انتخاب کنید",
                        });
                    } else {
                        const signature = entries
                            .sort(([a], [b]) => a.localeCompare(b))
                            .map(([k, v]) => `${k}:${v}`)
                            .join("|");

                        if (seenCombinations.has(signature)) {
                            ctx.addIssue({
                                code: "custom",
                                path: ["variants", index, "attributes"],
                                message: "این ترکیب قبلاً ثبت شده است",
                            });
                        } else {
                            seenCombinations.add(signature);
                        }
                    }
                }

                if (
                    variant.discountedPrice !== undefined &&
                    variant.discountedPrice !== 0 &&
                    variant.discountedPrice >= variant.basePrice
                ) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["variants", index, "discountedPrice"],
                        message:
                            "قیمت تخفیف نمی‌تواند مساوی یا بیشتر از قیمت اصلی باشد",
                    });
                }
            });
        });
}

export const productSchema = buildProductSchema(true);
export const editProductSchema = buildProductSchema(false);
