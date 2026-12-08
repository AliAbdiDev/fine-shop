"use client";

import * as React from "react";

import { ChevronDownIcon } from "lucide-react";

import { ColorSwatchDot } from "@/core/components/custom/ColorSwatchDot";
import { Badge } from "@/core/components/ui/badge";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxValue,
  VirtualizedComboboxList,
  useComboboxAnchor,
} from "@/core/components/ui/combobox";
import { isColorAttribute } from "@/core/utils/color-palette";

import {
  type AttributeDefinition,
  type AttributeTagOption,
  type VariantAttributesTagInputProps,
} from "./types";

function buildAttributeTagOptions(
  attributeList: AttributeDefinition[],
): AttributeTagOption[] {
  return attributeList.flatMap((attr) => {
    const attrLabel = attr.label || attr.key;
    return attr.values.map((val) => ({
      id: `${attr.key}:${val.value}`,
      attrKey: attr.key,
      attrLabel,
      value: val.value,
      label: val.label,
    }));
  });
}

function resolveSelectedTagOptions(
  value: Record<string, string> | undefined,
  allOptions: AttributeTagOption[],
  attributeList: AttributeDefinition[],
): AttributeTagOption[] {
  return Object.entries(value ?? {})
    .filter(([, v]) => v !== "")
    .map(([attrKey, val]) => {
      const matched = allOptions.find(
        (opt) => opt.attrKey === attrKey && opt.value === val,
      );
      if (matched) return matched;

      const attrDef = attributeList.find((a) => a.key === attrKey);
      return {
        id: `${attrKey}:${val}`,
        attrKey,
        attrLabel: attrDef?.label || attrKey,
        value: val,
        label: val,
      };
    });
}

/**
 * Multi-tag combobox allowing at most one selected value per attribute key.
 */
export function VariantAttributesTagInput({
  id,
  attributeList,
  value,
  onChange,
  onBlur,
  invalid,
}: VariantAttributesTagInputProps) {
  const anchor = useComboboxAnchor();

  const allOptions = React.useMemo<AttributeTagOption[]>(
    () => buildAttributeTagOptions(attributeList),
    [attributeList],
  );

  const selectedOptions = React.useMemo<AttributeTagOption[]>(
    () => resolveSelectedTagOptions(value, allOptions, attributeList),
    [value, allOptions, attributeList],
  );

  if (attributeList.length === 0) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        بدون ویژگی (محصول ساده)
      </Badge>
    );
  }

  const handleValueChange = (next: AttributeTagOption[]) => {
    // Keep at most one selected value per attribute key (latest selection wins).
    const nextRecord: Record<string, string> = {};
    for (const item of next) {
      nextRecord[item.attrKey] = item.value;
    }
    onChange(nextRecord);
  };

  return (
    <Combobox
      multiple
      autoHighlight
      items={allOptions}
      value={selectedOptions}
      onValueChange={(next) => handleValueChange(next as AttributeTagOption[])}
      itemToStringLabel={(item) => `${item.attrLabel}: ${item.label}`}
      itemToStringValue={(item) => item.id}
      isItemEqualToValue={(a, b) => a.id === b.id}
    >
      <ComboboxChips
        ref={anchor}
        aria-invalid={invalid || undefined}
        className="min-h-11 w-full md:min-h-10"
      >
        <ComboboxValue>
          {(items: AttributeTagOption[]) => (
            <React.Fragment>
              {items.map((item) => (
                <ComboboxChip
                  key={item.id}
                  onRemove={() => {
                    const nextRecord = { ...(value ?? {}) };
                    delete nextRecord[item.attrKey];
                    onChange(nextRecord);
                  }}
                >
                  {isColorAttribute(item.attrKey, item.attrLabel) && (
                    <ColorSwatchDot
                      label={item.label}
                      value={item.value}
                      size="xs"
                    />
                  )}
                  <span className="text-muted-foreground">
                    {item.attrLabel}:
                  </span>
                  <span>{item.label}</span>
                </ComboboxChip>
              ))}
              <ComboboxChipsInput
                id={id}
                aria-label={!id ? "ویژگی‌های ترکیب" : undefined}
                onBlur={onBlur}
                placeholder={
                  items.length === 0 ? "انتخاب تگ ویژگی‌ها..." : ""
                }
              />
              <ChevronDownIcon
                className="text-muted-foreground ms-auto size-4 shrink-0"
                aria-hidden="true"
              />
            </React.Fragment>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>ویژگی یا مقداری یافت نشد</ComboboxEmpty>
        <VirtualizedComboboxList<AttributeTagOption>
          getItemKey={(item) => item.id}
          renderItem={(item) => (
            <ComboboxItem value={item}>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{item.attrLabel}</Badge>
                {isColorAttribute(item.attrKey, item.attrLabel) && (
                  <ColorSwatchDot label={item.label} value={item.value} />
                )}
                <span>{item.label}</span>
              </div>
            </ComboboxItem>
          )}
        />
      </ComboboxContent>
    </Combobox>
  );
}
