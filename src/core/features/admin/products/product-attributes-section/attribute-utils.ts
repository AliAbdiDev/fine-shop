import { type ProductAttributeValue } from "@/core/types/entities.types";

export type AttributeListItem = {
  key: string;
  label?: string;
  values: ProductAttributeValue[];
};

type VariantWithAttributes = {
  attributes?: Record<string, string>;
};

/**
 * Inserts a new attribute or merges unique values into an existing attribute entry.
 */
export function upsertAttributeItem(
  currentAttributes: AttributeListItem[],
  key: string,
  label: string,
  values: ProductAttributeValue[],
): AttributeListItem[] {
  const existingIndex = currentAttributes.findIndex((att) => att.key === key);

  if (existingIndex < 0) {
    return [...currentAttributes, { key, label, values }];
  }

  const existing = currentAttributes[existingIndex];
  const mergedMap = new Map<string, ProductAttributeValue>();
  existing.values.forEach((v) => mergedMap.set(v.value, v));
  values.forEach((v) => mergedMap.set(v.value, v));

  return currentAttributes.map((att, idx) =>
    idx === existingIndex
      ? { ...att, values: Array.from(mergedMap.values()) }
      : att,
  );
}

/**
 * Checks whether an attribute key is referenced by any variant row.
 */
export function isAttributeUsedInVariants(
  variants: VariantWithAttributes[],
  key: string,
): boolean {
  return variants.some((variant) => Boolean(variant.attributes?.[key]));
}

/**
 * Checks whether a specific attribute key-value pair is referenced by any variant row.
 */
export function isAttributeValueUsedInVariants(
  variants: VariantWithAttributes[],
  attrKey: string,
  value: string,
): boolean {
  return variants.some((variant) => variant.attributes?.[attrKey] === value);
}

/**
 * Removes an attribute by key from the attribute list.
 */
export function removeAttributeFromList(
  currentAttributes: AttributeListItem[],
  key: string,
): AttributeListItem[] {
  return currentAttributes.filter((att) => att.key !== key);
}

/**
 * Removes a single value from an attribute and drops the attribute if no values remain.
 */
export function removeAttributeValueFromList(
  currentAttributes: AttributeListItem[],
  attrKey: string,
  valueToRemove: string,
): AttributeListItem[] {
  return currentAttributes
    .map((att) => {
      if (att.key !== attrKey) return att;
      return {
        ...att,
        values: att.values.filter((v) => v.value !== valueToRemove),
      };
    })
    .filter((att) => att.values.length > 0);
}
