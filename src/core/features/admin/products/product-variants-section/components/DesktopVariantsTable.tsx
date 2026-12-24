"use client";

import { isNonEmptyArray } from "@sindresorhus/is";
import { Controller } from "react-hook-form";

import { NumericField } from "@/core/components/custom/NumericField";
import { FieldError } from "@/core/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/core/components/ui/table";

import { type VariantsListProps } from "../types";
import { VariantAttributesTagInput } from "./VariantAttributesTagInput";
import { VariantColorSelect } from "./VariantColorSelect";
import { VariantDiscountBadge } from "./VariantDiscountBadge";
import { VariantRowActionButton } from "./VariantRowActionButton";

export function DesktopVariantsTable({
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
    <div className="border-border overflow-hidden rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-48">ویژگی‌های ترکیب</TableHead>
            {hasColors && <TableHead className="w-36">رنگ</TableHead>}
            <TableHead className="w-24">موجودی</TableHead>
            <TableHead className="w-36">قیمت پایه (تومان)</TableHead>
            <TableHead className="w-32">تخفیف (٪)</TableHead>
            <TableHead className="w-16 text-center">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {showDraftRow && (
            <TableRow className="bg-muted/20 align-top">
              <TableCell className="whitespace-normal">
                <div className="flex flex-col gap-1.5">
                  <VariantAttributesTagInput
                    attributeList={attributeList}
                    value={draftVariant.attributes ?? {}}
                    onChange={onDraftAttributesChange}
                    invalid={Boolean(draftErrors.attributes)}
                  />
                  {draftErrors.attributes && (
                    <FieldError>{String(draftErrors.attributes)}</FieldError>
                  )}
                </div>
              </TableCell>

              {hasColors && (
                <TableCell>
                  <div className="flex flex-col gap-1.5">
                    <VariantColorSelect
                      colorList={colorList}
                      value={draftVariant.color}
                      onChange={onDraftColorChange}
                      invalid={Boolean(draftErrors.color)}
                    />
                    {draftErrors.color && (
                      <FieldError>{draftErrors.color}</FieldError>
                    )}
                  </div>
                </TableCell>
              )}

              <TableCell>
                <NumericField
                  value={draftVariant.stock}
                  onValueChange={(next) => onDraftFieldChange("stock", next)}
                  ariaLabel="تعداد موجودی"
                  error={draftErrors.stock}
                />
              </TableCell>

              <TableCell>
                <NumericField
                  value={draftVariant.basePrice}
                  onValueChange={(next) =>
                    onDraftFieldChange("basePrice", next)
                  }
                  ariaLabel="قیمت پایه (تومان)"
                  error={draftErrors.basePrice}
                />
              </TableCell>

              <TableCell>
                <NumericField
                  value={draftVariant.discountPercent}
                  onValueChange={(next) =>
                    onDraftFieldChange("discountPercent", next)
                  }
                  ariaLabel="درصد تخفیف"
                  error={draftErrors.discountPercent}
                >
                  <VariantDiscountBadge
                    basePrice={draftVariant.basePrice}
                    discountPercent={draftVariant.discountPercent}
                  />
                </NumericField>
              </TableCell>

              <TableCell className="text-center">
                <VariantRowActionButton
                  action="add"
                  onAdd={onAdd}
                  onRemove={() => undefined}
                />
              </TableCell>
            </TableRow>
          )}

          {fields.map((fieldItem, index) => {
            const rowError = rowErrors[index];
            const rowValues = watchedVariants[index];
            const attrsError = rowError?.attributes;
            const colorError = rowError?.color;

            return (
              <TableRow key={fieldItem.id} className="align-top">
                <TableCell className="whitespace-normal">
                  <div className="flex flex-col gap-1.5">
                    <Controller
                      control={control}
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

                {hasColors && (
                  <TableCell>
                    <div className="flex flex-col gap-1.5">
                      <Controller
                        control={control}
                        name={`variants.${index}.color`}
                        render={({ field }) => (
                          <VariantColorSelect
                            colorList={colorList}
                            value={field.value}
                            onChange={field.onChange}
                            invalid={Boolean(colorError)}
                          />
                        )}
                      />
                      {colorError && <FieldError>{colorError}</FieldError>}
                    </div>
                  </TableCell>
                )}

                <TableCell>
                  <NumericField
                    control={control}
                    name={`variants.${index}.stock`}
                    ariaLabel="تعداد موجودی"
                    error={rowError?.stock}
                    onBlurField={() => onFieldTouch(index, "stock")}
                  />
                </TableCell>

                <TableCell>
                  <NumericField
                    control={control}
                    name={`variants.${index}.basePrice`}
                    ariaLabel="قیمت پایه (تومان)"
                    error={rowError?.basePrice}
                  />
                </TableCell>

                <TableCell>
                  <NumericField
                    control={control}
                    name={`variants.${index}.discountPercent`}
                    ariaLabel="درصد تخفیف"
                    error={rowError?.discountPercent}
                    onBlurField={() => onFieldTouch(index, "discountPercent")}
                  >
                    <VariantDiscountBadge
                      basePrice={rowValues?.basePrice}
                      discountPercent={rowValues?.discountPercent}
                    />
                  </NumericField>
                </TableCell>

                <TableCell className="text-center">
                  <VariantRowActionButton
                    action="remove"
                    onAdd={onAdd}
                    onRemove={() => onRemove(index)}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
