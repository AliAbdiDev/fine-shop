"use client";

import * as React from "react";

import { PlusIcon } from "lucide-react";

import { ColorSwatchDot } from "@/core/components/custom/ColorSwatchDot";
import { SelectField } from "@/core/components/custom/SelectField";
import { Button } from "@/core/components/ui/button";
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
import { Field, FieldLabel } from "@/core/components/ui/field";
import { type ProductAttributeValue } from "@/core/types/entities.types";
import { isColorAttribute } from "@/core/utils/color-palette";
import { cn } from "@/core/utils/helpers";

import { type AttributeSelectorBarProps } from "./types";

/**
 * Attribute key selector, multi-value combobox, and add button.
 */
export function AttributeSelectorBar({
  attributesData,
  isLoading,
  selectedKey,
  selectedValues,
  activeAttributeKeys,
  isMaxAttributesReached,
  onSelectKey,
  onSelectValues,
  onAdd,
}: AttributeSelectorBarProps) {
  const anchor = useComboboxAnchor();
  const selectedAttrGroup = attributesData.find(
    (item) => item.key === selectedKey,
  );
  const foundValuesByKey = selectedAttrGroup?.values ?? [];
  const isSelectedColor = isColorAttribute(
    selectedKey,
    selectedAttrGroup?.label,
  );
  const isValuesDisabled = !selectedKey || isLoading;

  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(12rem,16rem)_1fr_auto]">
      <Field>
        <FieldLabel htmlFor="attribute-key-select">نام ویژگی</FieldLabel>
        <SelectField
          id="attribute-key-select"
          key={`key-select-${attributesData.length}`}
          value={selectedKey ?? undefined}
          onValueChange={onSelectKey}
          options={attributesData.map((att) => ({
            value: att.key,
            label: att.label || att.key,
            disabled:
              isMaxAttributesReached && !activeAttributeKeys.includes(att.key),
          }))}
          isLoading={isLoading}
          placeholder="انتخاب ویژگی..."
          triggerClassName="min-h-11 md:min-h-10"
          virtualized
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="attribute-values-combobox">مقادیر ویژگی</FieldLabel>
        <Combobox
          multiple
          autoHighlight
          items={foundValuesByKey}
          value={selectedValues}
          onValueChange={(next) =>
            onSelectValues(next as ProductAttributeValue[])
          }
          itemToStringLabel={(item) => item.label}
          itemToStringValue={(item) => item.value}
          isItemEqualToValue={(a, b) => a.value === b.value}
          disabled={isValuesDisabled}
        >
          <ComboboxChips
            ref={anchor}
            className={cn(
              "min-h-11 md:min-h-10",
              isValuesDisabled && "cursor-not-allowed opacity-50",
            )}
          >
            <ComboboxValue>
              {(values: ProductAttributeValue[]) => (
                <React.Fragment>
                  {values.map((val) => (
                    <ComboboxChip
                      key={val.value}
                      onRemove={
                        isValuesDisabled
                          ? undefined
                          : () =>
                              onSelectValues(
                                selectedValues.filter(
                                  (v) => v.value !== val.value,
                                ),
                              )
                      }
                    >
                      {isSelectedColor && (
                        <ColorSwatchDot
                          label={val.label}
                          value={val.value}
                          size="xs"
                        />
                      )}
                      <span>{val.label}</span>
                    </ComboboxChip>
                  ))}
                  <ComboboxChipsInput
                    id="attribute-values-combobox"
                    placeholder={
                      values.length === 0
                        ? selectedKey
                          ? "مقادیر را انتخاب کنید..."
                          : "ابتدا نام ویژگی را انتخاب کنید"
                        : ""
                    }
                    disabled={isValuesDisabled}
                  />
                </React.Fragment>
              )}
            </ComboboxValue>
          </ComboboxChips>
          <ComboboxContent anchor={anchor}>
            <ComboboxEmpty>مقداری یافت نشد</ComboboxEmpty>
            <VirtualizedComboboxList<ProductAttributeValue>
              getItemKey={(item) => item.value}
              renderItem={(item) => (
                <ComboboxItem value={item}>
                  {isSelectedColor && (
                    <ColorSwatchDot label={item.label} value={item.value} />
                  )}
                  <span>{item.label}</span>
                </ComboboxItem>
              )}
            />
          </ComboboxContent>
        </Combobox>
      </Field>

      <Button
        type="button"
        variant="secondary"
        onClick={onAdd}
        disabled={isValuesDisabled}
        className="min-h-11 w-full md:mt-[1.625rem] md:min-h-10 md:w-auto"
      >
        <PlusIcon data-icon="inline-start" />
        افزودن ویژگی
      </Button>
    </div>
  );
}
