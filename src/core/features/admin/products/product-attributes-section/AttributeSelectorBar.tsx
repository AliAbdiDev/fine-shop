"use client";

import * as React from "react";

import { isEmptyArray } from "@sindresorhus/is";
import { cn } from "cn";
import { PlusIcon } from "lucide-react";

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
import {
  type ProductAttributeResponse,
  type ProductAttributeValueResponse,
} from "@/core/contracts/product";

type AttributeSelectorBarProps = {
  attributesData: ProductAttributeResponse[];
  isLoading: boolean;
  selectedKey: string | null;
  selectedValues: ProductAttributeValueResponse[];
  activeAttributeKeys: string[];
  isMaxAttributesReached: boolean;
  onSelectKey: (key: string) => void;
  onSelectValues: (values: ProductAttributeValueResponse[]) => void;
  onAdd: () => void;
};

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
  console.log("🚀 ~ AttributeSelectorBar ~ attributesData:", attributesData);
  const foundValuesByKey = selectedAttrGroup?.values ?? [];
  const isValuesDisabled = !selectedKey || isLoading;

  return (
    <div className="tablet:grid-cols-[minmax(12rem,16rem)_1fr_auto] grid grid-cols-1 items-start gap-4">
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
          triggerClassName="min-h-11 tablet:min-h-10"
          virtualized
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="attribute-values-combobox">
          مقادیر ویژگی
        </FieldLabel>
        <Combobox
          multiple
          autoHighlight
          items={foundValuesByKey}
          value={selectedValues}
          onValueChange={(next) =>
            onSelectValues(next as ProductAttributeValueResponse[])
          }
          itemToStringLabel={(item) => item.label}
          itemToStringValue={(item) => item.value}
          isItemEqualToValue={(a, b) => a.value === b.value}
          disabled={isValuesDisabled}
        >
          <ComboboxChips
            ref={anchor}
            className={cn(
              "tablet:min-h-10 min-h-11",
              isValuesDisabled && "cursor-not-allowed opacity-50",
            )}
          >
            <ComboboxValue>
              {(values: ProductAttributeValueResponse[]) => (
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
                      <span>{val.label}</span>
                    </ComboboxChip>
                  ))}
                  <ComboboxChipsInput
                    id="attribute-values-combobox"
                    placeholder={
                      isEmptyArray(values)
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
            <VirtualizedComboboxList<ProductAttributeValueResponse>
              getItemKey={(item) => item.value}
              renderItem={(item) => (
                <ComboboxItem value={item}>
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
        className="tablet:mt-6.5 tablet:min-h-10 tablet:w-auto min-h-11 w-full"
      >
        <PlusIcon data-icon="inline-start" />
        افزودن ویژگی
      </Button>
    </div>
  );
}
