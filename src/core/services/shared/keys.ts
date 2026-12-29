import { createQueryKeys } from "@lukemorales/query-key-factory";

import type { EntityId } from "@/core/types/entities.types";

export type ListParams = {
  page?: number;
  pageSize: number;
  search?: string;
  [key: string]: unknown;
};

/** Build a standardized TanStack Query key factory for a service domain. */
export function createKeys<P extends string>(prefix: P) {
  return createQueryKeys(prefix, {
    all: null,
    list: {
      queryKey: null,
      contextQueries: {
        page: (params: ListParams) => [params],
        infinite: (params: Omit<ListParams, "page">) => [params],
      },
    },
    detail: (id: EntityId) => [id],
  });
}
