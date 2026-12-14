import { type ProductAttributeValue, type ProductAttributes } from "@/core/types/entities.types";



/**
 * Inserts a new attribute or merges unique values into an existing attribute entry.
 */
export function upsertAttributeItem(
  current: ProductAttributes,
  key: string,
  label: string,
  values: ProductAttributeValue[],
): ProductAttributes {
  const idx = current.findIndex((att) => att.key === key);
  if (idx < 0) return [...current, { key, label, values }];

  const existing = current[idx];
  const merged = new Map<string, ProductAttributeValue>();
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
  current: ProductAttributes,
  key: string,
): ProductAttributes {
  return current.filter((att) => att.key !== key);
}

/**
 * Removes a single value from an attribute and drops the attribute if no values remain.
 */
export function removeAttributeValueFromList(
  current: ProductAttributes,
  attrKey: string,
  valueToRemove: string,
): ProductAttributes {
  return current
    .map((att) =>
      att.key === attrKey
        ? { ...att, values: att.values.filter((v) => v.value !== valueToRemove) }
        : att,
    )
    .filter((att) => att.values.length > 0);
}