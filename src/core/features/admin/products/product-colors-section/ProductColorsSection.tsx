"use client";

import * as React from "react";

import { isEmptyArray } from "@sindresorhus/is";
import { cn } from "cn";
import { AlertTriangleIcon } from "lucide-react";

import { ColorSwatchDot } from "@/core/components/custom/ColorSwatchDot";
import { Alert, AlertDescription } from "@/core/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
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
import { Field, FieldLabel } from "@/core/components/ui/field";
import { type ProductColorOption } from "@/core/contracts/product";

import { useProductColorsSection } from "./useProductColorsSection";

export function ProductColorsSection() {
  const {
    colorsData,
    isLoadingColors,
    currentColors,
    colorListError,
    isColorLocked,
    handleColorsChange,
  } = useProductColorsSection();

  const anchor = useComboboxAnchor();
  const isDisabled = isLoadingColors || isEmptyArray(colorsData);

  return (
    <Card>
      <CardHeader>
        <CardTitle>رنگ‌های محصول (اختیاری)</CardTitle>
        <CardDescription>
          رنگ‌هایی که این محصول در آن‌ها عرضه می‌شود را انتخاب کنید تا در جدول
          ترکیب‌ها قابل استفاده باشند.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {colorListError && (
          <Alert variant="destructive">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription>{colorListError}</AlertDescription>
          </Alert>
        )}

        <Field>
          <FieldLabel htmlFor="colors-combobox">رنگ‌ها</FieldLabel>
          <Combobox
            multiple
            autoHighlight
            items={colorsData}
            value={currentColors}
            onValueChange={(next) =>
              handleColorsChange(next as ProductColorOption[])
            }
            itemToStringLabel={(item) => item.label}
            itemToStringValue={(item) => item.value}
            isItemEqualToValue={(a, b) => a.value === b.value}
            disabled={isDisabled}
          >
            <ComboboxChips
              ref={anchor}
              className={cn(
                "min-h-11 tablet:min-h-10",
                isDisabled && "cursor-not-allowed opacity-50",
              )}
            >
              <ComboboxValue>
                {(values: ProductColorOption[]) => (
                  <React.Fragment>
                    {values.map((val) => {
                      const locked = isColorLocked(val);
                      return (
                        <ComboboxChip
                          key={val.value}
                          onRemove={
                            isDisabled || locked
                              ? undefined
                              : () =>
                                  handleColorsChange(
                                    currentColors.filter(
                                      (v) => v.value !== val.value,
                                    ),
                                  )
                          }
                        >
                          <ColorSwatchDot
                            label={val.label}
                            value={val.hex}
                            size="xs"
                          />
                          <span>{val.label}</span>
                        </ComboboxChip>
                      );
                    })}
                    <ComboboxChipsInput
                      id="colors-combobox"
                      placeholder={isEmptyArray(values) ? "انتخاب رنگ..." : ""}
                      disabled={isDisabled}
                    />
                  </React.Fragment>
                )}
              </ComboboxValue>
            </ComboboxChips>
            <ComboboxContent className={""} anchor={anchor}>
              <ComboboxEmpty>رنگی یافت نشد</ComboboxEmpty>
              {colorsData.map((color) => (
                <ComboboxItem key={color.value} value={color}>
                  <ColorSwatchDot label={color.label} value={color.hex} />
                  <span>{color.label}</span>
                </ComboboxItem>
              ))}
            </ComboboxContent>
          </Combobox>
        </Field>
      </CardContent>
    </Card>
  );
}
