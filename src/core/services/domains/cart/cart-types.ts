import { type CartItemInput } from "@/core/contracts/cart";
import { type EntityId } from "@/core/types/entities.types";

export type CartQueryOptions = {
  enabled?: boolean;
};

export type PreviewCartQueryOptions = {
  items: CartItemInput[];
  enabled?: boolean;
};

export type SetCartItemMutationVariables = {
  variantId: EntityId;
  quantity: number;
};
