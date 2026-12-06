"use client";

import * as React from "react";

import { PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { useWatch } from "react-hook-form";

import { notify } from "@/core/components/custom/notify";
import { SelectField } from "@/core/components/custom/SelectField";
import { useFormApi } from "@/core/components/custom/SmartForm";
import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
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
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/core/components/ui/combobox";
import { Field, FieldLabel } from "@/core/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/core/components/ui/table";
import { BREAKPOINTS } from "@/core/constants/misc";
import {
  isColorAttribute,
  resolveColorSwatch,
} from "@/core/features/shop/components/shop-explore/colorPalette";
import { useIsMobile } from "@/core/hooks/use-mobile";
import { useAttributes } from "@/core/services/domains/products/products-queries";
import { type ProductAttributeValue } from "@/core/types/entities.types";
import { cn } from "@/core/utils/helpers";
import { type productSchema } from "@/core/validation-schema/product";

function ColorSwatchDot({
  label,
  value,
  size = "sm",
}: {
  label: string;
  value: string;
  size?: "xs" | "sm";
}) {
  const swatch = resolveColorSwatch(label, value);
  if (!swatch) return null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block shrink-0 rounded-full",
        size === "xs" ? "size-3" : "size-3.5",
        swatch.needsBorder && "ring-1 ring-black/20 ring-inset",
      )}
      style={{ background: swatch.background }}
    />
  );
}

export function ProductAttributesSection() {
  const isMobile = useIsMobile(BREAKPOINTS.md);
  const form = useFormApi<typeof productSchema>();
  const getAllAtts = useAttributes({ enabled: true });

  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [selectedValues, setSelectedValues] = React.useState<
    ProductAttributeValue[]
  >([]);

  const anchor = useComboboxAnchor();
  const attsData = getAllAtts.data?.data ?? [];
  const selectedAttrGroup = attsData.find((item) => item.key === selectedKey);
  const foundValuesByKey = selectedAttrGroup?.values ?? [];
  const isSelectedColor = isColorAttribute(
    selectedKey,
    selectedAttrGroup?.label,
  );

  const watchedAttributes = useWatch({
    control: form.control,
    name: "attributeList",
  });
  const currentAttributes = watchedAttributes ?? [];

  const handleAddAttribute = () => {
    if (!selectedKey) {
      notify.error("نام ویژگی را انتخاب کنید.");
      return;
    }

    if (selectedValues.length === 0) {
      notify.error("حداقل یک مقدار برای ویژگی انتخاب کنید.");
      return;
    }

    const existingIndex = currentAttributes.findIndex(
      (att) => att.key === selectedKey,
    );

    if (existingIndex >= 0) {
      const existing = currentAttributes[existingIndex];
      const mergedMap = new Map<string, ProductAttributeValue>();
      existing.values.forEach((v) => mergedMap.set(v.value, v));
      selectedValues.forEach((v) => mergedMap.set(v.value, v));

      const nextAttributes = currentAttributes.map((att, idx) =>
        idx === existingIndex
          ? { ...att, values: Array.from(mergedMap.values()) }
          : att,
      );

      form.setValue("attributeList", nextAttributes, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      const nextAttributes = [
        ...currentAttributes,
        {
          key: selectedKey,
          label: selectedAttrGroup?.label ?? selectedKey,
          values: selectedValues,
        },
      ];

      form.setValue("attributeList", nextAttributes, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    setSelectedKey(null);
    setSelectedValues([]);
  };

  const handleRemoveAttribute = (key: string) => {
    const currentVariants = form.getValues("variants") ?? [];
    const isUsedInVariants = currentVariants.some((variant) =>
      Boolean(variant.attributes?.[key]),
    );

    if (isUsedInVariants) {
      notify.error(
        "این ویژگی در جدول ترکیب‌ها استفاده شده است و تا زمان حذف از ترکیب‌ها قابل حذف نیست.",
      );
      return;
    }

    const nextAttributes = currentAttributes.filter((att) => att.key !== key);

    form.setValue("attributeList", nextAttributes, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleRemoveAttributeValue = (
    attrKey: string,
    valueToRemove: string,
  ) => {
    const currentVariants = form.getValues("variants") ?? [];
    const isValueUsed = currentVariants.some(
      (variant) => variant.attributes?.[attrKey] === valueToRemove,
    );

    if (isValueUsed) {
      notify.error(
        "این مقدار در جدول ترکیب‌ها استفاده شده است و تا زمان تغییر ترکیب‌ها قابل حذف نیست.",
      );
      return;
    }

    const nextAttributes = currentAttributes
      .map((att) => {
        if (att.key !== attrKey) return att;
        return {
          ...att,
          values: att.values.filter((v) => v.value !== valueToRemove),
        };
      })
      .filter((att) => att.values.length > 0);

    form.setValue("attributeList", nextAttributes, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>ویژگی‌های محصول (اختیاری)</CardTitle>
        <CardDescription>
          در صورت نیاز، ویژگی‌ها و مقادیر مجاز آن‌ها را انتخاب کنید تا در جدول
          ترکیب‌ها قابل استفاده باشند.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(12rem,16rem)_1fr_auto]">
          <Field>
            <FieldLabel htmlFor="attribute-key-select">نام ویژگی</FieldLabel>
            <SelectField
              id="attribute-key-select"
              key={`key-select-${attsData.length}`}
              value={selectedKey ?? undefined}
              onValueChange={(val: string) => {
                setSelectedKey(val);
                const existing = currentAttributes.find(
                  (att) => att.key === val,
                );
                setSelectedValues(existing?.values ?? []);
              }}
              options={attsData.map((att) => ({
                value: att.key,
                label: att.label || att.key,
              }))}
              isLoading={getAllAtts.isPending}
              placeholder="انتخاب ویژگی..."
              triggerClassName="min-h-11 md:min-h-10"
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
                setSelectedValues(next as ProductAttributeValue[])
              }
              itemToStringLabel={(item) => item.label}
              itemToStringValue={(item) => item.value}
              isItemEqualToValue={(a, b) => a.value === b.value}
              disabled={!selectedKey || getAllAtts.isPending}
            >
              <ComboboxChips
                ref={anchor}
                className={cn(
                  "min-h-11 md:min-h-10",
                  (!selectedKey || getAllAtts.isPending) &&
                    "cursor-not-allowed opacity-50",
                )}
              >
                <ComboboxValue>
                  {(values: ProductAttributeValue[]) => (
                    <React.Fragment>
                      {values.map((val) => (
                        <ComboboxChip key={val.value}>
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
                        disabled={!selectedKey || getAllAtts.isPending}
                      />
                    </React.Fragment>
                  )}
                </ComboboxValue>
              </ComboboxChips>
              <ComboboxContent anchor={anchor}>
                <ComboboxEmpty>مقداری یافت نشد</ComboboxEmpty>
                <ComboboxList>
                  {(item: ProductAttributeValue) => (
                    <ComboboxItem key={item.value} value={item}>
                      {isSelectedColor && (
                        <ColorSwatchDot label={item.label} value={item.value} />
                      )}
                      <span>{item.label}</span>
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </Field>

          <Button
            type="button"
            variant="secondary"
            onClick={handleAddAttribute}
            disabled={!selectedKey || getAllAtts.isPending}
            className="min-h-11 w-full md:mt-[1.625rem] md:min-h-10 md:w-auto"
          >
            <PlusIcon data-icon="inline-start" />
            افزودن ویژگی
          </Button>
        </div>

        {currentAttributes.length > 0 &&
          (isMobile ? (
            <div className="flex flex-col gap-3">
              {currentAttributes.map((att) => (
                <div
                  key={att.key}
                  className="border-border bg-muted/20 flex flex-col gap-3 rounded-2xl border p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-vazir-bold text-foreground text-sm">
                      {att.label || att.key}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {att.values.map((val) => (
                      <Badge
                        key={val.value}
                        variant="secondary"
                        className="h-8 gap-1.5 px-2.5 pe-1.5"
                      >
                        {isColorAttribute(att.key, att.label) && (
                          <ColorSwatchDot
                            label={val.label}
                            value={val.value}
                            size="xs"
                          />
                        )}
                        <span>{val.label}</span>
                        <button
                          type="button"
                          aria-label={`حذف مقدار ${val.label}`}
                          onClick={() =>
                            handleRemoveAttributeValue(att.key, val.value)
                          }
                          className="text-muted-foreground hover:text-foreground rounded-full p-1 transition-colors"
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      </Badge>
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => handleRemoveAttribute(att.key)}
                    className="min-h-11 w-full"
                  >
                    <Trash2Icon data-icon="inline-start" />
                    حذف ویژگی
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="border-border overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>نام ویژگی</TableHead>
                    <TableHead>مقادیر انتخاب‌شده</TableHead>
                    <TableHead className="w-24 text-center">عملیات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currentAttributes.map((att) => (
                    <TableRow key={att.key}>
                      <TableCell className="font-medium">
                        {att.label || att.key}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <div className="flex flex-wrap gap-1.5">
                          {att.values.map((val) => (
                            <Badge
                              key={val.value}
                              variant="secondary"
                              className="gap-1.5 pe-1"
                            >
                              {isColorAttribute(att.key, att.label) && (
                                <ColorSwatchDot
                                  label={val.label}
                                  value={val.value}
                                  size="xs"
                                />
                              )}
                              <span>{val.label}</span>
                              <button
                                type="button"
                                aria-label={`حذف مقدار ${val.label}`}
                                onClick={() =>
                                  handleRemoveAttributeValue(att.key, val.value)
                                }
                                className="text-muted-foreground hover:text-foreground rounded-full p-0.5 transition-colors"
                              >
                                <XIcon className="size-3" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleRemoveAttribute(att.key)}
                        >
                          <Trash2Icon data-icon="inline-start" />
                          حذف
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ))}
      </CardContent>
    </Card>
  );
}
