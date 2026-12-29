import { createKeys } from "../../shared/keys";

const baseKeys = createKeys("cart");

export const cartKeys = {
  ...baseKeys,
  snapshot: () => [...baseKeys.all(), "snapshot"] as const,
  preview: (signature: string) =>
    [...baseKeys.all(), "preview", signature] as const,
};
