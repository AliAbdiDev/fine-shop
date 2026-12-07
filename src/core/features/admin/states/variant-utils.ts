import { type z } from "zod";

import { type productSchema } from "@/core/validation-schema/product";

export type ProductFormValues = z.input<typeof productSchema>;
export type VariantItemInput = ProductFormValues["variants"][number];

export type AttributeDefinition = {
  key: string;
  label?: string;
  values: Array<{ label: string; value: string }>;
};

export type VariantRowErrors = {
  attributes?: string;
  stock?: string;
  basePrice?: string;
  discountedPrice?: string;
};

export const DUPLICATE_VARIANT_ERROR = "این ترکیب قبلاً ثبت شده است";

export const EMPTY_DRAFT_VARIANT: VariantItemInput = {
  stock: "",
  basePrice: "",
  discountedPrice: "",
  attributes: {},
};

/**
 * Builds a deterministic signature from non-empty attribute entries of a variant.
 * When `allowedValues` is provided, ignores stale keys or values not in `attributeList`.
 */
export function getVariantSignature(
  attributes?: Record<string, string>,
  allowedValues?: Map<string, Set<string>>,
): string {
  return Object.entries(attributes ?? {})
    .filter(
      ([key, val]) =>
        val !== "" &&
        (!allowedValues || Boolean(allowedValues.get(key)?.has(val))),
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join("|");
}

function parseOptionalNumber(raw: unknown): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed === "") return undefined;
    return Number(trimmed);
  }
  return Number(raw);
}

function buildAllowedValuesMap(
  attributeList: AttributeDefinition[],
): Map<string, Set<string>> | undefined {
  if (attributeList.length === 0) return undefined;
  return new Map(
    attributeList.map((att) => [
      att.key,
      new Set(att.values.map((v) => v.value)),
    ]),
  );
}

function validateSingleVariantRow(
  variant: VariantItemInput,
  {
    hasAttributes,
    allowedValues,
    seenSignatures,
  }: {
    hasAttributes: boolean;
    allowedValues?: Map<string, Set<string>>;
    seenSignatures: Set<string>;
  },
): VariantRowErrors {
  const errors: VariantRowErrors = {};

  if (hasAttributes) {
    const signature = getVariantSignature(variant.attributes, allowedValues);
    if (!signature) {
      errors.attributes = "حداقل یک ویژگی برای این ترکیب انتخاب کنید";
    } else if (seenSignatures.has(signature)) {
      errors.attributes = DUPLICATE_VARIANT_ERROR;
    } else {
      seenSignatures.add(signature);
    }
  }

  const stock = parseOptionalNumber(variant.stock);
  if (
    stock === undefined ||
    !Number.isFinite(stock) ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    errors.stock = "تعداد موجودی باید عدد صحیح و غیرمنفی باشد";
  }

  const basePrice = parseOptionalNumber(variant.basePrice);
  if (
    basePrice === undefined ||
    !Number.isFinite(basePrice) ||
    basePrice <= 0
  ) {
    errors.basePrice = "قیمت پایه باید عددی معتبر و بزرگتر از صفر باشد";
  }

  const discountedPrice = parseOptionalNumber(variant.discountedPrice);
  if (discountedPrice !== undefined && discountedPrice !== 0) {
    if (!Number.isFinite(discountedPrice) || discountedPrice < 0) {
      errors.discountedPrice = "قیمت با تخفیف باید عددی معتبر و غیرمنفی باشد";
    } else if (
      basePrice !== undefined &&
      Number.isFinite(basePrice) &&
      basePrice > 0 &&
      discountedPrice >= basePrice
    ) {
      errors.discountedPrice =
        "قیمت تخفیف نمی‌تواند مساوی یا بیشتر از قیمت اصلی باشد";
    }
  }

  return errors;
}

/**
 * Converts a draft variant into a normalized variant payload item with cleaned attributes.
 */
export function buildVariantFromDraft(
  draft: VariantItemInput,
  attributeList: AttributeDefinition[],
): VariantItemInput {
  const allowedKeys = new Set(attributeList.map((att) => att.key));
  const cleanAttributes =
    attributeList.length > 0
      ? Object.fromEntries(
          Object.entries(draft.attributes ?? {}).filter(
            ([key, val]) => val !== "" && allowedKeys.has(key),
          ),
        )
      : {};

  return {
    stock: Number(draft.stock),
    basePrice: Number(draft.basePrice),
    discountedPrice:
      String(draft.discountedPrice ?? "").trim() !== ""
        ? Number(draft.discountedPrice)
        : undefined,
    attributes: cleanAttributes,
  };
}

/**
 * Checks whether the draft input row contains any user-entered values.
 */
export function hasDraftVariantInput(
  draft: VariantItemInput,
  attributeList: AttributeDefinition[],
): boolean {
  const hasStock = String(draft.stock ?? "").trim() !== "";
  const hasBase = String(draft.basePrice ?? "").trim() !== "";
  const hasDiscount = String(draft.discountedPrice ?? "").trim() !== "";
  const allowedValues = buildAllowedValuesMap(attributeList);
  const hasAttrs =
    getVariantSignature(draft.attributes, allowedValues).length > 0;

  return hasStock || hasBase || hasDiscount || hasAttrs;
}

/**
 * Validates the draft input row against committed variants and attribute definitions.
 */
export function validateDraftVariant(
  draft: VariantItemInput,
  committedVariants: ProductFormValues["variants"],
  attributeList: AttributeDefinition[],
): { errors: VariantRowErrors; isValid: boolean } {
  const hasAttributes = attributeList.length > 0;
  const allowedValues = buildAllowedValuesMap(attributeList);
  const seenSignatures = new Set<string>();

  if (hasAttributes) {
    for (const row of committedVariants ?? []) {
      const sig = getVariantSignature(row.attributes, allowedValues);
      if (sig) seenSignatures.add(sig);
    }
  }

  const errors = validateSingleVariantRow(draft, {
    hasAttributes,
    allowedValues,
    seenSignatures,
  });

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}

/**
 * Validates all committed variant rows (per-row and cross-row) outside of Zod so errors
 * update live and block invalid additions/submissions.
 */
export function validateVariants(
  variants: ProductFormValues["variants"],
  attributeList: AttributeDefinition[],
): {
  rootError: string | undefined;
  rowErrors: Record<number, VariantRowErrors>;
  isValid: boolean;
} {
  if (!variants || variants.length === 0) {
    return {
      rootError: "ثبت حداقل یک ترکیب برای محصول الزامی است",
      rowErrors: {},
      isValid: false,
    };
  }

  const hasAttributes = attributeList.length > 0;
  if (!hasAttributes && variants.length > 1) {
    return {
      rootError: "برای محصول بدون ویژگی فقط یک ترکیب ساده مجاز است",
      rowErrors: {},
      isValid: false,
    };
  }

  const allowedValues = buildAllowedValuesMap(attributeList);
  const seenSignatures = new Set<string>();
  const rowErrors: Record<number, VariantRowErrors> = {};
  let hasAnyRowError = false;

  variants.forEach((variant, index) => {
    const errors = validateSingleVariantRow(variant, {
      hasAttributes,
      allowedValues,
      seenSignatures,
    });

    if (Object.keys(errors).length > 0) {
      rowErrors[index] = errors;
      hasAnyRowError = true;
    }
  });

  return {
    rootError: undefined,
    rowErrors,
    isValid: !hasAnyRowError,
  };
}
