"use client";

import { isNonEmptyArray } from "@sindresorhus/is";
import { Controller } from "react-hook-form";

import { NumericField } from "@/core/components/custom/NumericField";
import { Field, FieldError, FieldLabel } from "@/core/components/ui/field";
import { toPersianNum } from "@/core/utils/helpers";

import { type VariantsListProps } from "../types";
import { VariantAttributesTagInput } from "./VariantAttributesTagInput";
import { VariantColorSelect } from "./VariantColorSelect";
import { VariantDiscountBadge } from "./VariantDiscountBadge";
import { VariantRowActionButton } from "./VariantRowActionButton";

export function MobileVariantsList({
  control,
  fields,
  watchedVariants,
  rowErrors,
  attributeList,
  colorList,
  showDraftRow,
  draftVariant,
  draftErrors,
  onDraftFieldChange,
  onDraftColorChange,
  onDraftAttributesChange,
  onFieldTouch,
  onAdd,
  onRemove,
}: VariantsListProps) {
  const hasColors = isNonEmptyArray(colorList);

  return (
    <div className="flex flex-col gap-3">
      {showDraftRow && (
        <div className="border-border bg-muted/30 flex flex-col gap-4 rounded-2xl border border-dashed p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-vazir-bold text-foreground text-sm">
              افزودن ترکیب جدید
            </span>
            <VariantRowActionButton
              action="add"
              onAdd={onAdd}
              onRemove={() => undefined}
              className="size-11"
              iconClassName="size-4"
            />
          </div>

          <Field>
            <FieldLabel htmlFor="mobile-draft-variant-attributes">
              ویژگی‌های ترکیب
            </FieldLabel>
            <VariantAttributesTagInput
              id="mobile-draft-variant-attributes"
              attributeList={attributeList}
              value={draftVariant.attributes ?? {}}
              onChange={onDraftAttributesChange}
              invalid={Boolean(draftErrors.attributes)}
            />
            {draftErrors.attributes && (
              <FieldError>{String(draftErrors.attributes)}</FieldError>
            )}
          </Field>

          {hasColors && (
            <Field>
              <FieldLabel htmlFor="mobile-draft-variant-color">رنگ</FieldLabel>
              <VariantColorSelect
                id="mobile-draft-variant-color"
                colorList={colorList}
                value={draftVariant.color}
                onChange={onDraftColorChange}
                invalid={Boolean(draftErrors.color)}
              />
              {draftErrors.color && (
                <FieldError>{draftErrors.color}</FieldError>
              )}
            </Field>
          )}

          <NumericField
            value={draftVariant.stock}
            onValueChange={(next) => onDraftFieldChange("stock", next)}
            id="mobile-draft-variant-stock"
            label="تعداد موجودی"
            error={draftErrors.stock}
            inputClassName="min-h-11"
          />

          <NumericField
            value={draftVariant.basePrice}
            onValueChange={(next) => onDraftFieldChange("basePrice", next)}
            id="mobile-draft-variant-basePrice"
            label="قیمت پایه (تومان)"
            error={draftErrors.basePrice}
            inputClassName="min-h-11"
          />

          <NumericField
            value={draftVariant.discountPercent}
            onValueChange={(next) =>
              onDraftFieldChange("discountPercent", next)
            }
            id="mobile-draft-variant-discountPercent"
            label="درصد تخفیف (٪)"
            error={draftErrors.discountPercent}
            inputClassName="min-h-11"
          >
            <VariantDiscountBadge
              basePrice={draftVariant.basePrice}
              discountPercent={draftVariant.discountPercent}
            />
          </NumericField>
        </div>
      )}

      {fields.map((fieldItem, index) => {
        const rowError = rowErrors[index];
        const rowValues = watchedVariants[index];
        const attrsError = rowError?.attributes;
        const colorError = rowError?.color;
        const attrsInputId = `mobile-variant-attributes-${index}`;
        const colorInputId = `mobile-variant-color-${index}`;

        return (
          <div
            key={fieldItem.id}
            className="border-border bg-muted/20 flex flex-col gap-4 rounded-2xl border p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-vazir-bold text-foreground text-sm">
                ترکیب {toPersianNum(index + 1)}
              </span>
              <VariantRowActionButton
                action="remove"
                onAdd={onAdd}
                onRemove={() => onRemove(index)}
                className="size-11"
                iconClassName="size-4"
              />
            </div>

            <Field>
              <FieldLabel htmlFor={attrsInputId}>ویژگی‌های ترکیب</FieldLabel>
              <Controller
                control={control}
                name={`variants.${index}.attributes`}
                render={({ field }) => (
                  <VariantAttributesTagInput
                    id={attrsInputId}
                    attributeList={attributeList}
                    value={field.value ?? {}}
                    onChange={field.onChange}
                    invalid={Boolean(attrsError)}
                  />
                )}
              />
              {attrsError && <FieldError>{String(attrsError)}</FieldError>}
            </Field>

            {hasColors && (
              <Field>
                <FieldLabel htmlFor={colorInputId}>رنگ</FieldLabel>
                <Controller
                  control={control}
                  name={`variants.${index}.color`}
                  render={({ field }) => (
                    <VariantColorSelect
                      id={colorInputId}
                      colorList={colorList}
                      value={field.value}
                      onChange={field.onChange}
                      invalid={Boolean(colorError)}
                    />
                  )}
                />
                {colorError && <FieldError>{colorError}</FieldError>}
              </Field>
            )}

            <NumericField
              control={control}
              name={`variants.${index}.stock`}
              id={`mobile-variant-stock-${index}`}
              label="تعداد موجودی"
              error={rowError?.stock}
              inputClassName="min-h-11"
              onBlurField={() => onFieldTouch(index, "stock")}
            />

            <NumericField
              control={control}
              name={`variants.${index}.basePrice`}
              id={`mobile-variant-basePrice-${index}`}
              label="قیمت پایه (تومان)"
              error={rowError?.basePrice}
              inputClassName="min-h-11"
            />

            <NumericField
              control={control}
              name={`variants.${index}.discountPercent`}
              id={`mobile-variant-discountPercent-${index}`}
              label="درصد تخفیف (٪)"
              error={rowError?.discountPercent}
              inputClassName="min-h-11"
              onBlurField={() => onFieldTouch(index, "discountPercent")}
            >
              <VariantDiscountBadge
                basePrice={rowValues?.basePrice}
                discountPercent={rowValues?.discountPercent}
              />
            </NumericField>
          </div>
        );
      })}
    </div>
  );
}
