import { isNonEmptyArray } from "@sindresorhus/is";

import {
  type ProductAttributeResponse,
  type ProductAttributeValueResponse,
} from "@/core/contracts/product";

/**
 * Inserts a new attribute or merges unique values into an existing attribute entry.
 */
export function upsertAttributeItem(
  current: ProductAttributeResponse[],
  key: string,
  label: string,
  values: ProductAttributeValueResponse[],
): ProductAttributeResponse[] {
  const idx = current.findIndex((att) => att.key === key);
  if (idx < 0) return [...current, { key, label, values }];

  const existing = current[idx];
  const merged = new Map<string, ProductAttributeValueResponse>();
  existing.values.forEach((v) => merged.set(v.value, v));
  values.forEach((v) => merged.set(v.value, v));

  return current.map((att, i) =>
    i === idx ? { ...att, values: Array.from(merged.values()) } : att,
  );
}

/**
 * Removes an attribute by key from the attribute list.
 */
export function removeAttributeFromList(
  current: ProductAttributeResponse[],
  key: string,
): ProductAttributeResponse[] {
  return current.filter((att) => att.key !== key);
}

/**
 * Removes a single value from an attribute and drops the attribute if no values remain.
 */
export function removeAttributeValueFromList(
  current: ProductAttributeResponse[],
  attrKey: string,
  valueToRemove: string,
): ProductAttributeResponse[] {
  return current
    .map((att) =>
      att.key === attrKey
        ? { ...att, values: att.values.filter((v) => v.value !== valueToRemove) }
        : att,
    )
    .filter((att) => isNonEmptyArray(att.values));
}