import { z } from "zod";

import { type Override } from "@/core/types/misc";
import {
  imageFile,
  maxCharacter,
  phoneNumberSchema,
} from "@/core/validation-schema/misc";

import { type UserResponse } from "./types";

export const userSchema = z
  .object({
    firstName: maxCharacter().min(2, "حداقل ۲ کاراکتر وارد کنید"),
    lastName: maxCharacter().min(2, "حداقل ۲ کاراکتر وارد کنید"),
    phoneNumber: phoneNumberSchema,
    avatar: z.union([
      z.undefined(),
      z.null(),
      z.string("لطفا تصویری معتبر آپلود کنید"),
      imageFile,
    ]),
  }) satisfies z.ZodType<
    Override<
      Omit<UserResponse, "email">,
      { avatar?: UserResponse["avatar"] | undefined | null }
    >
  >;

export type UserFormValues = z.infer<typeof userSchema>;
