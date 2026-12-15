import { type Control, type UseFieldArrayReturn } from "react-hook-form";

import {
  type AttributeDefinition,
  type ProductTypeSchema,
  type VariantItemInput,
  type VariantRowErrors,
} from "@/core/features/admin/products/product-variants-section/variant-utils";
import { type ProductColor } from "@/core/types/entities.types";

export type {
  AttributeDefinition,
  ProductTypeSchema as ProductFormValues,
  VariantItemInput,
  VariantRowErrors,
};

export type AttributeTagOption = {
  id: string;
  attrKey: string;
  attrLabel: string;
  value: string;
  label: string;
};

export type VariantsListProps = {
  control: Control<ProductTypeSchema>;
  fields: UseFieldArrayReturn<ProductTypeSchema, "variants">["fields"];
  watchedVariants: ProductTypeSchema["variants"];
  rowErrors: Record<number, VariantRowErrors>;
  attributeList: AttributeDefinition[];
  colorList: ProductColor[];
  showDraftRow: boolean;
  draftVariant: VariantItemInput;
  draftErrors: VariantRowErrors;
  onDraftFieldChange: (
    field: "stock" | "basePrice" | "discountedPrice",
    value: string,
  ) => void;
  onDraftColorChange: (color: number | undefined) => void;
  onDraftAttributesChange: (attributes: Record<string, string>) => void;
  onFieldTouch: (rowIndex: number, field: keyof VariantRowErrors) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
};