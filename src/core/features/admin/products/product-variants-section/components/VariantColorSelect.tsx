"use client";

import * as React from "react";

import { isEmptyArray, isNullOrUndefined } from "@sindresorhus/is";

import { ColorSwatchDot } from "@/core/components/custom/ColorSwatchDot";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxValue,
  useComboboxAnchor,
} from "@/core/components/ui/combobox";
import { type ProductColorOption } from "@/core/contracts/product";
import { type EntityId } from "@/core/types/entities.types";

type VariantColorSelectProps = {
  id?: string;
  colorList: ProductColorOption[];
  value?: EntityId | null;
  onChange: (next: EntityId | undefined) => void;
  invalid?: boolean;
};

/**
 * Single-select color picker backed by Combobox multiple-mode but limited to one value.
 */
export function VariantColorSelect({
  id,
  colorList,
  value,
  onChange,
  invalid,
}: VariantColorSelectProps) {
  const anchor = useComboboxAnchor();
  const selected = React.useMemo(
    () =>
      !isNullOrUndefined(value)
        ? (colorList.find((c) => c.id === value) ?? null)
        : null,
    [colorList, value],
  );

  return (
    <Combobox
      multiple
      autoHighlight
      items={colorList}
      value={selected ? [selected] : []}
      onValueChange={(next) => {
        const arr = next as ProductColorOption[];
        if (isEmptyArray(arr)) {
          onChange(undefined);
        } else {
          onChange(arr[arr.length - 1].id);
        }
      }}
      itemToStringLabel={(item) => item.label}
      itemToStringValue={(item) => String(item.id ?? item.value)}
      isItemEqualToValue={(a, b) => a.id === b.id}
    >
      <ComboboxChips
        ref={anchor}
        aria-invalid={invalid || undefined}
        className="min-h-11 w-full tablet:min-h-10"
      >
        <ComboboxValue>
          {(values: ProductColorOption[]) => (
            <React.Fragment>
              {values.map((val) => (
                <ComboboxChip
                  key={val.id ?? val.value}
                  onRemove={() => onChange(undefined)}
                >
                  <ColorSwatchDot label={val.label} value={val.hex} size="xs" />
                  <span>{val.label}</span>
                </ComboboxChip>
              ))}
              <ComboboxChipsInput
                id={id}
                placeholder={isEmptyArray(values) ? "انتخاب رنگ..." : ""}
              />
            </React.Fragment>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>رنگی یافت نشد</ComboboxEmpty>
        {colorList.map((color) => (
          <ComboboxItem key={color.id ?? color.value} value={color}>
            <ColorSwatchDot label={color.label} value={color.hex} />
            <span>{color.label}</span>
          </ComboboxItem>
        ))}
      </ComboboxContent>
    </Combobox>
  );
}
