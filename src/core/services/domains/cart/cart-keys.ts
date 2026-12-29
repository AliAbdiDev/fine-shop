import { createQueryKeys } from "@lukemorales/query-key-factory";

export const cartKeys = createQueryKeys("cart", {
  snapshot: null,
  preview: (signature: string) => [signature],
});
