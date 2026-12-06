import { z } from "zod";

import { type User } from "@/core/types/entities.types";
import { type Override } from "@/core/types/misc";

import { imageFile, maxCharacter, phoneNumberSchema } from "./misc";

export const userSchema = z
    .object({
        firstName: maxCharacter().min(2, "حداقل ۲ کاراکتر وارد کنید"),
        lastName: maxCharacter().min(2, "حداقل ۲ کاراکتر وارد کنید"),
        phoneNumber: phoneNumberSchema,
        avatar: z.union([
            z.undefined(),
            z.null(),
            z.url("لطفا تصویری معتبر آپلود کنید"),
            imageFile,
        ]),
    }) satisfies z.ZodType<
    Override<Omit<User, "email">, { avatar?: User["avatar"] | undefined | null }>
>;

export type UserTypeSchema = z.infer<typeof userSchema>;
