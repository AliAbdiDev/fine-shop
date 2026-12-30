
import {
  isEmptyArray,
  isEmptyObject,
  isEmptyString,
  isInteger,
  isNonEmptyArray,
  isNonEmptyObject,
  isNullOrUndefined,
  isString,
  isUndefined,
} from "@sindresorhus/is";

import {
  type ProductColorOption,
  type ProductFormValues,
} from "@/core/contracts/product";
import { type EntityId } from "@/core/types/entities.types";
import { safeCalculateDiscount } from "@/core/utils/calculate";

export type VariantItemInput = ProductFormValues["variants"][number];

export type AttributeDefinition = {
  key: string;
  label?: string;
  values: Array<{ label: string; value: string }>;
};

export type VariantRowErrors = {
  color?: string;
  attributes?: string;
  stock?: string;
  basePrice?: string;
  discountPercent?: string;
};

export const DUPLICATE_VARIANT_ERROR = "این ترکیب قبلاً ثبت شده است";

export const EMPTY_DRAFT_VARIANT: VariantItemInput = {
  stock: "",
  basePrice: "",
  discountPercent: "",
  color: undefined,
  attributes: {},
};

/**
 * Builds a deterministic signature from non-empty attribute entries and color id.
 * When `allowedValues` is provided, ignores stale keys or values not in `attributeList`.
 */
export function getVariantSignature(
  attributes?: Record<string, string>,
  colorId?: EntityId | null,
  allowedValues?: Map<string, Set<string>>,
): string {
  const attrsPart = Object.entries(attributes ?? {})
    .filter(
      ([key, val]) =>
        !isEmptyString(val) &&
        (!allowedValues || Boolean(allowedValues.get(key)?.has(val))),
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join("|");
  const colorPart =
    !isNullOrUndefined(colorId) ? `c:${colorId}` : "";
  return [attrsPart, colorPart].filter(Boolean).join("|");
}

function parseOptionalNumber(raw: unknown): number | undefined {
  if (isNullOrUndefined(raw)) return undefined;
  if (isString(raw)) {
    const trimmed = raw.trim();
    if (isEmptyString(trimmed)) return undefined;
    return Number(trimmed);
  }
  return Number(raw);
}

function buildAllowedValuesMap(
  attributeList: AttributeDefinition[],
): Map<string, Set<string>> | undefined {
  if (isEmptyArray(attributeList)) return undefined;
  return new Map(
    attributeList.map((att) => [
      att.key,
      new Set(att.values.map((v) => v.value)),
    ]),
  );
}

function buildAllowedColorIds(
  colorList: ProductColorOption[],
): Set<EntityId> | undefined {
  if (isEmptyArray(colorList)) return undefined;
  const ids = colorList
    .map((c) => c.id)
    .filter((id): id is EntityId => !isUndefined(id));
  return isNonEmptyArray(ids) ? new Set(ids) : undefined;
}

function validateSingleVariantRow(
  variant: VariantItemInput,
  {
    hasAttributes,
    hasColors,
    allowedValues,
    allowedColorIds,
    seenSignatures,
  }: {
    hasAttributes: boolean;
    hasColors: boolean;
    allowedValues?: Map<string, Set<string>>;
    allowedColorIds?: Set<EntityId>;
    seenSignatures: Set<string>;
  },
): VariantRowErrors {
  const errors: VariantRowErrors = {};

  if (hasColors) {
    if (isNullOrUndefined(variant.color)) {
      errors.color = "رنگ را انتخاب کنید";
    } else if (allowedColorIds && !allowedColorIds.has(variant.color)) {
      errors.color = "رنگ انتخاب‌شده در لیست رنگ‌های محصول نیست";
    }
  }

  if (hasAttributes) {
    const attrsSig = getVariantSignature(
      variant.attributes,
      undefined,
      allowedValues,
    );
    if (!attrsSig) {
      errors.attributes = "حداقل یک ویژگی برای این ترکیب انتخاب کنید";
    }
  }

  if ((hasAttributes || hasColors) && !errors.color && !errors.attributes) {
    const sig = getVariantSignature(
      variant.attributes,
      variant.color,
      allowedValues,
    );
    if (sig) {
      if (seenSignatures.has(sig)) {
        if (hasAttributes) {
          errors.attributes = DUPLICATE_VARIANT_ERROR;
        } else {
          errors.color = DUPLICATE_VARIANT_ERROR;
        }
      } else {
        seenSignatures.add(sig);
      }
    }
  }

  const stock = parseOptionalNumber(variant.stock);
  if (
    isUndefined(stock) ||
    !Number.isFinite(stock) ||
    !isInteger(stock) ||
    stock < 0
  ) {
    errors.stock = "تعداد موجودی باید عدد صحیح و غیرمنفی باشد";
  }

  const basePrice = parseOptionalNumber(variant.basePrice);
  if (
    isUndefined(basePrice) ||
    !Number.isFinite(basePrice) ||
    basePrice <= 0
  ) {
    errors.basePrice = "قیمت پایه باید عددی معتبر و بزرگتر از صفر باشد";
  }

  const discountPercent = parseOptionalNumber(variant.discountPercent);
  if (!isUndefined(discountPercent)) {
    if (
      !Number.isFinite(discountPercent) ||
      !isInteger(discountPercent) ||
      discountPercent < 1 ||
      discountPercent > 100
    ) {
      errors.discountPercent = "درصد تخفیف باید عدد صحیح بین ۱ تا ۱۰۰ باشد";
    } else if (
      !isUndefined(basePrice) &&
      Number.isFinite(basePrice) &&
      basePrice > 0
    ) {
      const discountResult = safeCalculateDiscount(basePrice, discountPercent);
      if (
        !discountResult.success ||
        discountResult.data.finalPrice < 0 ||
        discountResult.data.finalPrice >= basePrice
      ) {
        errors.discountPercent =
          "این درصد تخفیف قیمت نهایی معتبری ایجاد نمی‌کند؛ درصد تخفیف را بیشتر کنید یا قیمت پایه را افزایش دهید";
      }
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
    isNonEmptyArray(attributeList)
      ? Object.fromEntries(
        Object.entries(draft.attributes ?? {}).filter(
          ([key, val]) => !isEmptyString(val) && allowedKeys.has(key),
        ),
      )
      : {};

  return {
    stock: Number(draft.stock),
    basePrice: Number(draft.basePrice),
    discountPercent:
      !isEmptyString(String(draft.discountPercent ?? "").trim())
        ? Number(draft.discountPercent)
        : undefined,
    color: draft.color,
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
  const hasStock = !isEmptyString(String(draft.stock ?? "").trim());
  const hasBase = !isEmptyString(String(draft.basePrice ?? "").trim());
  const hasDiscount = !isEmptyString(String(draft.discountPercent ?? "").trim());
  const allowedValues = buildAllowedValuesMap(attributeList);
  const hasAttrsOrColor =
    getVariantSignature(draft.attributes, draft.color, allowedValues).length >
    0;

  return hasStock || hasBase || hasDiscount || hasAttrsOrColor;
}

/**
 * Validates the draft input row against committed variants, attribute definitions and color list.
 */
export function validateDraftVariant(
  draft: VariantItemInput,
  committedVariants: ProductFormValues["variants"],
  attributeList: AttributeDefinition[],
  colorList: ProductColorOption[],
): { errors: VariantRowErrors; isValid: boolean } {
  const hasAttributes = isNonEmptyArray(attributeList);
  const hasColors = isNonEmptyArray(colorList);
  const allowedValues = buildAllowedValuesMap(attributeList);
  const allowedColorIds = buildAllowedColorIds(colorList);
  const seenSignatures = new Set<string>();

  if (hasAttributes || hasColors) {
    for (const row of committedVariants ?? []) {
      const sig = getVariantSignature(row.attributes, row.color, allowedValues);
      if (sig) seenSignatures.add(sig);
    }
  }

  const errors = validateSingleVariantRow(draft, {
    hasAttributes,
    hasColors,
    allowedValues,
    allowedColorIds,
    seenSignatures,
  });

  return {
    errors,
    isValid: isEmptyObject(errors),
  };
}

/**
 * Validates all committed variant rows (per-row and cross-row) outside of Zod so errors
 * update live and block invalid additions/submissions.
 */
export function validateVariants(
  variants: ProductFormValues["variants"],
  attributeList: AttributeDefinition[],
  colorList: ProductColorOption[],
): {
  rootError: string | undefined;
  rowErrors: Record<number, VariantRowErrors>;
  isValid: boolean;
} {
  if (!variants || isEmptyArray(variants)) {
    return {
      rootError: "ثبت حداقل یک ترکیب برای محصول الزامی است",
      rowErrors: {},
      isValid: false,
    };
  }

  const hasAttributes = isNonEmptyArray(attributeList);
  const hasColors = isNonEmptyArray(colorList);

  if (!hasAttributes && !hasColors && variants.length > 1) {
    return {
      rootError: "برای محصول بدون ویژگی و رنگ فقط یک ترکیب ساده مجاز است",
      rowErrors: {},
      isValid: false,
    };
  }

  const allowedValues = buildAllowedValuesMap(attributeList);
  const allowedColorIds = buildAllowedColorIds(colorList);
  const seenSignatures = new Set<string>();
  const rowErrors: Record<number, VariantRowErrors> = {};
  let hasAnyRowError = false;

  variants.forEach((variant, index) => {
    const errors = validateSingleVariantRow(variant, {
      hasAttributes,
      hasColors,
      allowedValues,
      allowedColorIds,
      seenSignatures,
    });

    if (isNonEmptyObject(errors)) {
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