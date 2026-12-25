import { type EntityId } from "@/core/types/entities.types";

export type Category = {
  id?: EntityId;
  name: string;
  slug: string;
};

export type Categories = Array<Category>;
