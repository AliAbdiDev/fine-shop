import {
  format as formatWithJalali,
  isValid as isValidDate,
  parse as parseWithJalali,
} from "date-fns-jalali";
import {
  type FieldPath,
  type FieldValues,
  type UseFormSetError,
} from "react-hook-form";
import { z } from "zod";

import { digitsArToEn, digitsFaToEn } from "@/core/utils/helpers";

import {
  type FieldMessage,
  type FieldNormalizer,
  type ServerErrorPayload,
} from "./types";

/* -------------------------------------------------------------------------- */
/*                              error collection                              */
/* -------------------------------------------------------------------------- */

const IGNORED_ERROR_KEYS = new Set(["ref", "message", "type", "types"]);

export function collectFieldMessages(
  error: unknown,
  messages: FieldMessage[] = [],
): FieldMessage[] {
  if (!error || typeof error !== "object") {
    return messages;
  }

  if (Array.isArray(error)) {
    for (const item of error) {
      collectFieldMessages(item, messages);
    }

    return messages;
  }

  const node = error as Record<string, unknown>;

  if (typeof node.message === "string" && node.message.length > 0) {
    messages.push({ message: node.message });
  }

  if (
    node.types &&
    typeof node.types === "object" &&
    !Array.isArray(node.types)
  ) {
    for (const value of Object.values(node.types)) {
      if (typeof value === "string" && value.length > 0) {
        messages.push({ message: value });
      } else if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === "string" && item.length > 0) {
            messages.push({ message: item });
          }
        }
      }
    }
  }

  for (const [key, value] of Object.entries(node)) {
    if (IGNORED_ERROR_KEYS.has(key)) {
      continue;
    }
    collectFieldMessages(value, messages);
  }

  return messages;
}

/* -------------------------------------------------------------------------- */
/*                         i18n: default Zod messages                         */
/* -------------------------------------------------------------------------- */

let localeInstalled = false;

export function installPersianFormLocale() {
  if (localeInstalled) {
    return;
  }

  localeInstalled = true;

  const runtime = z as unknown as {
    config?: (config: unknown) => void;
    locales?: { fa?: () => unknown };
  };

  if (typeof runtime.config === "function" && runtime.locales?.fa) {
    runtime.config(runtime.locales.fa());
  }
}

installPersianFormLocale();

/* -------------------------------------------------------------------------- */
/*                    normalization: Persian/Arabic digits                    */
/* -------------------------------------------------------------------------- */

export const normalizeNumerals: FieldNormalizer = (value) =>
  digitsArToEn(digitsFaToEn(value));

function readTextChangeValue(event: unknown): string | null {
  if (typeof event === "string") {
    return event;
  }

  if (!event || typeof event !== "object" || !("target" in event)) {
    return null;
  }

  const target = (event as { target: unknown }).target as
    | (HTMLInputElement & { type?: string })
    | null;

  if (!target || typeof target.value !== "string") {
    return null;
  }

  if (
    target.type === "checkbox" ||
    target.type === "radio" ||
    target.type === "file"
  ) {
    return null;
  }

  return target.value;
}

export function createNormalizedChangeHandler(
  onChange: (...event: unknown[]) => void,
  normalize: FieldNormalizer | false,
) {
  if (!normalize) {
    return onChange;
  }

  return (event: unknown) => {
    const raw = readTextChangeValue(event);

    if (raw === null) {
      return onChange(event);
    }

    const next = normalize(raw);

    return next === raw ? onChange(event) : onChange(next);
  };
}

/* -------------------------------------------------------------------------- */
/*                          Jalali date schema helpers                        */
/* -------------------------------------------------------------------------- */

const JALALI_DATE_PATTERN = "yyyy/MM/dd";

export function formatJalaliDate(
  date: Date | null | undefined,
  pattern: string = JALALI_DATE_PATTERN,
) {
  if (!date || !isValidDate(date)) {
    return "";
  }

  return formatWithJalali(date, pattern);
}

export function parseJalaliDate(
  value: string,
  pattern: string = JALALI_DATE_PATTERN,
): Date | null {
  const parsed = parseWithJalali(
    normalizeNumerals(value.trim()),
    pattern,
    new Date(),
  );

  return isValidDate(parsed) ? parsed : null;
}

export function jalaliDate(options?: { pattern?: string; message?: string }) {
  const {
    pattern = JALALI_DATE_PATTERN,
    message = "تاریخ را به شکل ۱۴۰۴/۰۵/۲۵ وارد کنید",
  } = options ?? {};

  return z
    .string()
    .transform((value) => parseJalaliDate(value, pattern))
    .refine((date): date is Date => date !== null, { message });
}

/* -------------------------------------------------------------------------- */
/*                              server-side errors                            */
/* -------------------------------------------------------------------------- */

export function applyServerErrors<TFieldValues extends FieldValues>(
  form: { setError: UseFormSetError<TFieldValues> },
  payload: ServerErrorPayload<TFieldValues>,
) {
  if (payload.message) {
    form.setError("root", { type: "server", message: payload.message });
  }

  const fields = (payload.fields ?? {}) as Record<
    string,
    string | string[] | undefined
  >;

  for (const [name, message] of Object.entries(fields)) {
    const text: string | undefined = Array.isArray(message)
      ? message.join(" ")
      : message;

    if (!text) {
      continue;
    }

    form.setError(name as FieldPath<TFieldValues>, {
      type: "server",
      message: text,
    });
  }
}
