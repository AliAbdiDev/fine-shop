import { isNonEmptyStringAndNotWhitespace, isPositiveNumber } from "@sindresorhus/is";
import { z } from "zod";

import { maxCharacter, stringSchema } from "@/core/validation-schema/misc";

export const MAX_PRODUCT_ATTRIBUTES = 20;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
];

export const fileImageSchema = z
    .custom<File>(
        (val) => typeof File !== "undefined" && val instanceof File,
        { message: "فایل تصویر معتبر نیست" },
    )
    .refine(
        (file) => ACCEPTED_IMAGE_TYPES.includes(file.type),
        "فرمت تصویر باید JPG، PNG یا WebP باشد",
    )
    .refine(
        (file) => file.size <= MAX_IMAGE_SIZE_BYTES,
        "حجم هر تصویر نباید بیشتر از 5 مگابایت باشد",
    );

const productImageSchema = z.object({
    url: z.url('تصویر نامعتبر است'),
});

const imageItemSchema = z.union([fileImageSchema, productImageSchema], 'تصویر نامعتبر است');

const productColorSchema = z.object({
    id: z.number().optional(),
    label: maxCharacter(),
    value: maxCharacter(),
    hex: stringSchema,
});

export const productVariantSchema = z.object({
    id: z.number().optional(),
    basePrice: z.union([z.number(), z.string()]).optional(),
    discountPercent: z.union([z.number(), z.string()]).optional(),
    stock: z.union([z.number(), z.string()]).optional(),
    color: z.number().optional(),
    attributes: z.record(z.string(), z.string()),
});


export const productSchema = z.object({
    title: maxCharacter().trim(),
    category: maxCharacter().refine(
        (val) => {
            const num = Number(val);
            return isNonEmptyStringAndNotWhitespace(val) && Number.isInteger(num) && isPositiveNumber(num);
        },
        "دسته‌بندی انتخاب‌شده معتبر نیست",
    ),
    categoryLabel: stringSchema.optional(),
    isAvailable: z.boolean(),
    description: maxCharacter(5000).trim().optional(),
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
                        { message: "مقدارهای این ویژگی درست وارد نشده‌اند" },
                    )
                    .min(1, "حداقل یک گزینه برای این ویژگی انتخاب کنید"),
            }),
            { message: "مشخصات واردشده برای ویژگی‌ها مشکل دارد" },
        )
        .max(
            MAX_PRODUCT_ATTRIBUTES,
            "حداکثر 20 ویژگی داینامیک برای هر محصول مجاز است",
        ).optional(),
    images: z.array(imageItemSchema, { error: 'تصویر معتبر بارگزاری کنید' })
        .optional(),
    colorList: z
        .array(productColorSchema, { message: "رنگ‌های انتخاب‌شده مشکل دارند" })
        .optional(),
    variants: z.array(productVariantSchema, {
        message: "مدل‌های محصول درست وارد نشده‌اند",
    }),
});

export type ProductFormValues = z.infer<typeof productSchema>;