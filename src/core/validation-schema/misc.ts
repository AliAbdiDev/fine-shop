import { z } from "zod";

export const emailShema = z
    .email({ error: "ایمیل وارد شده نامعتبر است" })
    .lowercase()
    .trim();

export const stringSchema = z.string("لطفا مقداری را وارد کنید").trim();

export const numberSchema = z.coerce.number("لطفا عدد وارد کنید");

export const maxCharacter = (number = 100) =>
    stringSchema.max(number, `حداکثر ${number} کاراکتر میتوانید وارد کنید`);

export const phoneNumberSchema = z
    .string("لطفا شماره تماس را وارد کنید")
    .trim()
    .regex(/^09\d{9}$/, "شماره تماس باید با 09 شروع شده و 11 رقم باشد");

export const imageFile = z
    .file("لطفا فایل تصویر را وارد کنید")
    .refine((file) => file.size <= 5 * 1024 * 1024, {
        message: "حجم هر تصویر نباید بیشتر از 5 مگابایت باشد.",
    });
