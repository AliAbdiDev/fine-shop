"use client";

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

import { type VariantsListProps } from "./types";
import { VariantAttributesTagInput } from "./VariantAttributesTagInput";
import { VariantDiscountBadge } from "./VariantDiscountBadge";
import { VariantRowActionButton } from "./VariantRowActionButton";

/**
 * Desktop table layout for product variants editing with a leading draft input row.
 */
export function DesktopVariantsTable({
  control,
  fields,
  watchedVariants,
  rowErrors,
  attributeList,
  showDraftRow,
  draftVariant,
  draftErrors,
  onDraftFieldChange,
  onDraftAttributesChange,
  onFieldTouch,
  onAdd,
  onRemove,
}: VariantsListProps) {
  return (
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
                  value={draftVariant.discountedPrice}
                  onValueChange={(next) =>
                    onDraftFieldChange("discountedPrice", next)
                  }
                  ariaLabel="قیمت با تخفیف (تومان)"
                  error={draftErrors.discountedPrice}
                >
                  <VariantDiscountBadge
                    basePrice={draftVariant.basePrice}
                    discountedPrice={draftVariant.discountedPrice}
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
                    name={`variants.${index}.discountedPrice`}
                    ariaLabel="قیمت با تخفیف (تومان)"
                    error={rowError?.discountedPrice}
                    onBlurField={() => onFieldTouch(index, "discountedPrice")}
                  >
                    <VariantDiscountBadge
                      basePrice={rowValues?.basePrice}
                      discountedPrice={rowValues?.discountedPrice}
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
