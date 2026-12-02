import type { EntityId } from "@/core/types/entities.types";

export type ListParams = {
  page?: number;
  pageSize: number;
  search?: string;
  [key: string]: unknown;
};

type Prefix = string;

/** Build a standardized TanStack Query key factory for a service domain. */
export function createKeys<P extends Prefix>(prefix: P) {
  return {
    all: () => [prefix] as const,
    lists: () => [prefix, "list"] as const,
    list: (params: ListParams) => [prefix, "list", params] as const,
    infinite: (params: Omit<ListParams, "page">) =>
      [prefix, "list", "infinite", params] as const,
    details: () => [prefix, "detail"] as const,
    detail: (id: EntityId) => [prefix, "detail", id] as const,
  };
}
