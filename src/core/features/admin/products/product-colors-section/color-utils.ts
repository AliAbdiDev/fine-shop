import { isUndefined } from "@sindresorhus/is";

import { type ProductColorOption } from "@/core/contracts/product";
import { type EntityId } from "@/core/types/entities.types";

/**
 * Deduplicates product color selections by `value` (and `id` when present), preserving first order.
 */
export function dedupeColorList(
  colors: ProductColorOption[],
): ProductColorOption[] {
  const seenValues = new Set<string>();
  const seenIds = new Set<EntityId>();
  const unique: ProductColorOption[] = [];

  for (const color of colors) {
    if (seenValues.has(color.value)) continue;
    if (!isUndefined(color.id) && seenIds.has(color.id)) continue;

    seenValues.add(color.value);
    if (!isUndefined(color.id)) seenIds.add(color.id);
    unique.push(color);
  }

  return unique;
}
