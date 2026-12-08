import { type AttributeListItem } from "@/core/features/admin/products/product-attributes-section/attribute-utils";
import {
  type ProductAttribute,
  type ProductAttributeValue,
} from "@/core/types/entities.types";

export type { AttributeListItem };

export type AttributeSelectorBarProps = {
  attributesData: ProductAttribute[];
  isLoading: boolean;
  selectedKey: string | null;
  selectedValues: ProductAttributeValue[];
  activeAttributeKeys: string[];
  isMaxAttributesReached: boolean;
  onSelectKey: (key: string) => void;
  onSelectValues: (values: ProductAttributeValue[]) => void;
  onAdd: () => void;
};

export type AttributeValueBadgesProps = {
  attrKey: string;
  attrLabel?: string;
  values: ProductAttributeValue[];
  onRemoveValue: (attrKey: string, value: string) => void;
  compact?: boolean;
};

export type SelectedAttributesListProps = {
  attributes: AttributeListItem[];
  onRemoveAttribute: (key: string) => void;
  onRemoveValue: (attrKey: string, value: string) => void;
};
