"use client";

import { isNonEmptyArray } from "@sindresorhus/is";

import { ResponsiveSwitch } from "@/core/components/custom/layout/ResponsiveSwitch";
import { Alert, AlertDescription } from "@/core/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { BREAKPOINTS } from "@/core/constants/breakpoints";
import { useProductVariantsSection } from "@/core/features/admin/products/product-variants-section/useProductVariantsSection";

import { DesktopVariantsTable } from "./DesktopVariantsTable";
import { MobileVariantsList } from "./MobileVariantsList";

export function ProductVariantsSection() {
  const {
    control,
    fields,
    attributeList,
    colorList,
    watchedVariants,
    rowErrors,
    variantsRootMessage,
    showDraftRow,
    draftVariant,
    draftErrors,
    setDraftField,
    setDraftColor,
    setDraftAttributes,
    onFieldTouch,
    handleAddVariant,
    handleRemoveVariant,
  } = useProductVariantsSection();

  return (
    <Card>
      <CardHeader>
        <CardTitle>ترکیب‌ها و قیمت‌گذاری محصول (الزامی)</CardTitle>
        <CardDescription>
          تعداد موجودی، قیمت پایه و درصد تخفیف (۱ تا ۱۰۰) را برای هر ترکیب ثبت
          کنید.
          {isNonEmptyArray(attributeList)
            ? " با توجه به تعریف ویژگی‌ها، انتخاب تگ ویژگی برای هر ردیف الزامی است."
            : " در صورت نداشتن ویژگی، مقادیر محصول به‌عنوان یک ترکیب ساده ثبت می‌شود."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {variantsRootMessage && (
          <Alert variant="destructive">
            <AlertDescription>{variantsRootMessage}</AlertDescription>
          </Alert>
        )}

        <ResponsiveSwitch
          breakpoint={BREAKPOINTS.desktop}
          mobile={
            <MobileVariantsList
              control={control}
              fields={fields}
              watchedVariants={watchedVariants}
              rowErrors={rowErrors}
              attributeList={attributeList}
              colorList={colorList}
              showDraftRow={showDraftRow}
              draftVariant={draftVariant}
              draftErrors={draftErrors}
              onDraftFieldChange={setDraftField}
              onDraftColorChange={setDraftColor}
              onDraftAttributesChange={setDraftAttributes}
              onFieldTouch={onFieldTouch}
              onAdd={handleAddVariant}
              onRemove={handleRemoveVariant}
            />
          }
          desktop={
            <DesktopVariantsTable
              control={control}
              fields={fields}
              watchedVariants={watchedVariants}
              rowErrors={rowErrors}
              attributeList={attributeList}
              colorList={colorList}
              showDraftRow={showDraftRow}
              draftVariant={draftVariant}
              draftErrors={draftErrors}
              onDraftFieldChange={setDraftField}
              onDraftColorChange={setDraftColor}
              onDraftAttributesChange={setDraftAttributes}
              onFieldTouch={onFieldTouch}
              onAdd={handleAddVariant}
              onRemove={handleRemoveVariant}
            />
          }
        />
      </CardContent>
    </Card>
  );
}
