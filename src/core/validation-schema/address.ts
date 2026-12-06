import { z } from "zod";

import { maxCharacter, phoneNumberSchema, stringSchema } from "./misc";

export const addressSchema = z.object({
    title: maxCharacter().min(1, "لطفاً عنوان آدرس را وارد کنید"),
    recipientName: maxCharacter().min(1, "نام تحویل‌گیرنده الزامی است"),
    phone: phoneNumberSchema,
    province: maxCharacter().min(1, "استان الزامی است"),
    city: maxCharacter().min(1, "شهر الزامی است"),
    postalCode: stringSchema.regex(/^\d{10}$/, "کد پستی باید ۱۰ رقم باشد"),
    addressDetail: maxCharacter(500).min(
        5,
        "نشانی دقیق پستی را به طور کامل وارد کنید",
    ),
    isDefault: z.boolean(),
});

export type AddressTypeSchema = z.infer<typeof addressSchema>;
