import { z } from "zod";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

export const emailSchema = z
  .string()
  .trim()
  .pipe(z.email({ error: "ایمیل وارد شده نامعتبر است" }));

export const stringSchema = z.string("لطفا مقداری را وارد کنید").trim();

export const numberSchema = z.coerce.number("لطفا عدد وارد کنید");

export const maxCharacter = (number = 100) =>
  stringSchema.max(number, `حداکثر ${number} کاراکتر میتوانید وارد کنید`);

export const phoneNumberSchema = z
  .string("لطفا شماره تماس را وارد کنید")
  .trim()
  .regex(/^09\d{9}$/, "شماره تماس باید با 09 شروع شده و 11 رقم باشد");

export const imageFile = z
  .custom<File>((val) => typeof File !== "undefined" && val instanceof File, {
    message: "فایل تصویر معتبر نیست",
  })
  .refine(
    (file) => ACCEPTED_IMAGE_TYPES.includes(file.type),
    "فرمت تصویر باید JPG، PNG یا WebP باشد",
  )
  .refine(
    (file) => file.size <= MAX_IMAGE_SIZE_BYTES,
    "حجم هر تصویر نباید بیشتر از 5 مگابایت باشد",
  );
