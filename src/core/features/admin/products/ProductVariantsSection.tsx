"use client";

import * as React from "react";

import { ChevronDownIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Controller, useFieldArray, useFormState, useWatch } from "react-hook-form";

import {
  normalizeNumerals,
  useFormApi,
} from "@/core/components/custom/SmartForm";
import { Alert, AlertDescription } from "@/core/components/ui/alert";
import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import {
  Card,
  CardAction,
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
import { Field, FieldError, FieldLabel } from "@/core/components/ui/field";
import { Input } from "@/core/components/ui/input";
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
import { safeCalculateDiscountPercent } from "@/core/utils/calculate";
import { cn, toPersianNum } from "@/core/utils/helpers";
import { type productSchema } from "@/core/validation-schema/product";

type AttributeDefinition = {
  key: string;
  label?: string;
  values: Array<{ label: string; value: string }>;
};

type AttributeTagOption = {
  id: string;
  attrKey: string;
  attrLabel: string;
  value: string;
  label: string;
};

function VariantAttributesTagInput({
  attributeList,
  value,
  onChange,
  invalid,
}: {
  attributeList: AttributeDefinition[];
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  invalid?: boolean;
}) {
  const anchor = useComboboxAnchor();

  const allOptions = React.useMemo<AttributeTagOption[]>(() => {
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
  }, [attributeList]);

  const selectedOptions = React.useMemo<AttributeTagOption[]>(() => {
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
  }, [value, allOptions, attributeList]);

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
              {items.map((item) => {
                const swatch = isColorAttribute(item.attrKey, item.attrLabel)
                  ? resolveColorSwatch(item.label, item.value)
                  : null;

                return (
                  <ComboboxChip key={item.id}>
                    {swatch && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-block size-3 shrink-0 rounded-full",
                          swatch.needsBorder &&
                            "ring-1 ring-black/20 ring-inset",
                        )}
                        style={{ background: swatch.background }}
                      />
                    )}
                    <span className="text-muted-foreground">
                      {item.attrLabel}:
                    </span>
                    <span>{item.label}</span>
                  </ComboboxChip>
                );
              })}
              <ComboboxChipsInput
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
        <ComboboxList>
          {(item: AttributeTagOption) => {
            const swatch = isColorAttribute(item.attrKey, item.attrLabel)
              ? resolveColorSwatch(item.label, item.value)
              : null;

            return (
              <ComboboxItem key={item.id} value={item}>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{item.attrLabel}</Badge>
                  {swatch && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-block size-3.5 shrink-0 rounded-full",
                        swatch.needsBorder && "ring-1 ring-black/20 ring-inset",
                      )}
                      style={{ background: swatch.background }}
                    />
                  )}
                  <span>{item.label}</span>
                </div>
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function VariantDiscountBadge({
  basePrice,
  discountedPrice,
}: {
  basePrice: unknown;
  discountedPrice: unknown;
}) {
  const base = Number(basePrice);
  const discounted = Number(discountedPrice);

  if (
    !Number.isFinite(base) ||
    !Number.isFinite(discounted) ||
    base <= 0 ||
    discounted <= 0 ||
    discounted >= base
  ) {
    return null;
  }

  const res = safeCalculateDiscountPercent(base, discounted);
  if (!res.success || res.data <= 0) return null;

  return <Badge variant="secondary">٪{toPersianNum(res.data)} تخفیف</Badge>;
}

export function ProductVariantsSection() {
  const isMobile = useIsMobile(BREAKPOINTS.md);
  const form = useFormApi<typeof productSchema>();
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "variants",
  });

  const attributeList =
    useWatch({ control: form.control, name: "attributeList" }) ?? [];
  const watchedVariants =
    useWatch({ control: form.control, name: "variants" }) ?? [];

  const { errors } = useFormState({ control: form.control });
  const variantsError = errors.variants;
  const variantsRootMessage =
    typeof variantsError?.message === "string"
      ? variantsError.message
      : typeof variantsError?.root?.message === "string"
        ? variantsError.root.message
        : undefined;

  const handleAddVariant = () => {
    append({
      basePrice: 0,
      discountedPrice: undefined,
      stock: 0,
      attributes: {},
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>ترکیب‌ها و قیمت‌گذاری محصول (الزامی)</CardTitle>
        <CardDescription>
          تعداد موجودی، قیمت پایه و قیمت با تخفیف را برای هر ترکیب ثبت کنید.
          {attributeList.length > 0
            ? " با توجه به تعریف ویژگی‌ها، انتخاب تگ ویژگی برای هر ردیف الزامی است."
            : " در صورت نداشتن ویژگی، مقادیر محصول به‌عنوان یک ترکیب ساده ثبت می‌شود."}
        </CardDescription>
        {!isMobile && (
          <CardAction>
            <Button
              type="button"
              variant="secondary"
              onClick={handleAddVariant}
            >
              <PlusIcon data-icon="inline-start" />
              افزودن ترکیب
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {isMobile && (
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddVariant}
            className="min-h-11 w-full"
          >
            <PlusIcon data-icon="inline-start" />
            افزودن ترکیب
          </Button>
        )}

        {variantsRootMessage && (
          <Alert variant="destructive">
            <AlertDescription>{variantsRootMessage}</AlertDescription>
          </Alert>
        )}

        {isMobile ? (
          <div className="flex flex-col gap-3">
            {fields.map((fieldItem, index) => {
              const rowError = variantsError?.[index];
              const rowValues = watchedVariants[index];
              const attrsError = rowError?.attributes?.message;
              const stockError = rowError?.stock?.message;
              const basePriceError = rowError?.basePrice?.message;
              const discountedPriceError = rowError?.discountedPrice?.message;

              return (
                <div
                  key={fieldItem.id}
                  className="border-border bg-muted/20 flex flex-col gap-4 rounded-2xl border p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-vazir-bold text-foreground text-sm">
                      ترکیب {toPersianNum(index + 1)}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="حذف ترکیب"
                      disabled={fields.length <= 1}
                      className="text-destructive hover:text-destructive size-11"
                      onClick={() => remove(index)}
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>

                  <Field>
                    <FieldLabel>ویژگی‌های ترکیب</FieldLabel>
                    <Controller
                      control={form.control}
                      name={`variants.${index}.attributes`}
                      render={({ field }) => (
                        <VariantAttributesTagInput
                          attributeList={attributeList}
                          value={field.value ?? {}}
                          onChange={field.onChange}
                          invalid={Boolean(attrsError)}
                        />
                      )}
                    />
                    {attrsError && (
                      <FieldError>{String(attrsError)}</FieldError>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor={`mobile-variant-stock-${index}`}>
                      تعداد موجودی
                    </FieldLabel>
                    <Controller
                      control={form.control}
                      name={`variants.${index}.stock`}
                      render={({ field }) => (
                        <Input
                          id={`mobile-variant-stock-${index}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          placeholder="۰"
                          aria-invalid={Boolean(stockError)}
                          className="min-h-11"
                          value={
                            (field.value as string | number | undefined) ?? ""
                          }
                          onBlur={field.onBlur}
                          onChange={(e) =>
                            field.onChange(normalizeNumerals(e.target.value))
                          }
                        />
                      )}
                    />
                    {stockError && (
                      <FieldError>{String(stockError)}</FieldError>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor={`mobile-variant-basePrice-${index}`}>
                      قیمت پایه (تومان)
                    </FieldLabel>
                    <Controller
                      control={form.control}
                      name={`variants.${index}.basePrice`}
                      render={({ field }) => (
                        <Input
                          id={`mobile-variant-basePrice-${index}`}
                          type="number"
                          step={1000}
                          inputMode="numeric"
                          min={0}
                          placeholder="۰"
                          aria-invalid={Boolean(basePriceError)}
                          className="min-h-11"
                          value={
                            (field.value as string | number | undefined) ?? ""
                          }
                          onBlur={field.onBlur}
                          onChange={(e) =>
                            field.onChange(normalizeNumerals(e.target.value))
                          }
                        />
                      )}
                    />
                    {basePriceError && (
                      <FieldError>{String(basePriceError)}</FieldError>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel
                      htmlFor={`mobile-variant-discountedPrice-${index}`}
                    >
                      قیمت با تخفیف (تومان)
                    </FieldLabel>
                    <Controller
                      control={form.control}
                      name={`variants.${index}.discountedPrice`}
                      render={({ field }) => (
                        <Input
                          id={`mobile-variant-discountedPrice-${index}`}
                          type="number"
                          step={1000}
                          inputMode="numeric"
                          min={0}
                          placeholder="۰"
                          aria-invalid={Boolean(discountedPriceError)}
                          className="min-h-11"
                          value={
                            (field.value as string | number | undefined) ?? ""
                          }
                          onBlur={field.onBlur}
                          onChange={(e) =>
                            field.onChange(normalizeNumerals(e.target.value))
                          }
                        />
                      )}
                    />
                    <VariantDiscountBadge
                      basePrice={rowValues?.basePrice}
                      discountedPrice={rowValues?.discountedPrice}
                    />
                    {discountedPriceError && (
                      <FieldError>{String(discountedPriceError)}</FieldError>
                    )}
                  </Field>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border-border overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-64">ویژگی‌های ترکیب</TableHead>
                  <TableHead className="w-32">تعداد موجودی</TableHead>
                  <TableHead className="w-44">قیمت پایه (تومان)</TableHead>
                  <TableHead className="w-44">قیمت با تخفیف (تومان)</TableHead>
                  <TableHead className="w-20 text-center">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fields.map((fieldItem, index) => {
                  const rowError = variantsError?.[index];
                  const rowValues = watchedVariants[index];
                  const attrsError = rowError?.attributes?.message;
                  const stockError = rowError?.stock?.message;
                  const basePriceError = rowError?.basePrice?.message;
                  const discountedPriceError =
                    rowError?.discountedPrice?.message;

                  return (
                    <TableRow key={fieldItem.id} className="align-top">
                      <TableCell className="whitespace-normal">
                        <div className="flex flex-col gap-1.5">
                          <Controller
                            control={form.control}
                            name={`variants.${index}.attributes`}
                            render={({ field }) => (
                              <VariantAttributesTagInput
                                attributeList={attributeList}
                                value={field.value ?? {}}
                                onChange={field.onChange}
                                invalid={Boolean(attrsError)}
                              />
                            )}
                          />
                          {attrsError && (
                            <FieldError>{String(attrsError)}</FieldError>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col gap-1.5">
                          <Controller
                            control={form.control}
                            name={`variants.${index}.stock`}
                            render={({ field }) => (
                              <Input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                placeholder="۰"
                                aria-invalid={Boolean(stockError)}
                                value={
                                  (field.value as
                                    | string
                                    | number
                                    | undefined) ?? ""
                                }
                                onBlur={field.onBlur}
                                onChange={(e) =>
                                  field.onChange(
                                    normalizeNumerals(e.target.value),
                                  )
                                }
                              />
                            )}
                          />
                          {stockError && (
                            <FieldError>{String(stockError)}</FieldError>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col gap-1.5">
                          <Controller
                            control={form.control}
                            name={`variants.${index}.basePrice`}
                            render={({ field }) => (
                              <Input
                                type="number"
                                step={1000}
                                inputMode="numeric"
                                min={0}
                                placeholder="۰"
                                aria-invalid={Boolean(basePriceError)}
                                value={
                                  (field.value as
                                    | string
                                    | number
                                    | undefined) ?? ""
                                }
                                onBlur={field.onBlur}
                                onChange={(e) =>
                                  field.onChange(
                                    normalizeNumerals(e.target.value),
                                  )
                                }
                              />
                            )}
                          />
                          {basePriceError && (
                            <FieldError>{String(basePriceError)}</FieldError>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col gap-1.5">
                          <Controller
                            control={form.control}
                            name={`variants.${index}.discountedPrice`}
                            render={({ field }) => (
                              <Input
                                type="number"
                                step={1000}
                                inputMode="numeric"
                                min={0}
                                placeholder="۰"
                                aria-invalid={Boolean(discountedPriceError)}
                                value={
                                  (field.value as
                                    | string
                                    | number
                                    | undefined) ?? ""
                                }
                                onBlur={field.onBlur}
                                onChange={(e) =>
                                  field.onChange(
                                    normalizeNumerals(e.target.value),
                                  )
                                }
                              />
                            )}
                          />
                          <VariantDiscountBadge
                            basePrice={rowValues?.basePrice}
                            discountedPrice={rowValues?.discountedPrice}
                          />
                          {discountedPriceError && (
                            <FieldError>
                              {String(discountedPriceError)}
                            </FieldError>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label="حذف ترکیب"
                          disabled={fields.length <= 1}
                          className="text-destructive hover:text-destructive"
                          onClick={() => remove(index)}
                        >
                          <Trash2Icon />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
