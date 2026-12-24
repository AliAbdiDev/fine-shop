"use client";

import { AlertTriangleIcon } from "lucide-react";

import { Alert, AlertDescription } from "@/core/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { MAX_PRODUCT_ATTRIBUTES } from "@/core/contracts/product";

import { AttributeSelectorBar } from "./AttributeSelectorBar";
import { SelectedAttributesList } from "./SelectedAttributesList";
import { useProductAttributesSection } from "./useProductAttributesSection";

export function ProductAttributesSection() {
  const {
    attributesData,
    isLoadingAttributes,
    selectedKey,
    selectedValues,
    currentAttributes,
    attributeListError,
    isMaxAttributesReached,
    setSelectedValues,
    handleSelectKey,
    handleAddAttribute,
    handleRemoveAttribute,
    handleRemoveAttributeValue,
  } = useProductAttributesSection();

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
        {attributeListError && (
          <Alert variant="destructive">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription>{attributeListError}</AlertDescription>
          </Alert>
        )}

        {isMaxAttributesReached && (
          <Alert className="border-warning/90 bg-warning/10 text-warning-foreground">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription className="text-current">
              حداکثر {MAX_PRODUCT_ATTRIBUTES} ویژگی داینامیک برای هر محصول
              مجاز است. اکنون به سقف مجاز رسیده‌اید و برای افزودن ویژگی جدید
              باید یکی از ویژگی‌های فعلی را حذف کنید.
            </AlertDescription>
          </Alert>
        )}

        <AttributeSelectorBar
          attributesData={attributesData}
          isLoading={isLoadingAttributes}
          selectedKey={selectedKey}
          selectedValues={selectedValues}
          activeAttributeKeys={currentAttributes.map((att) => att.key)}
          isMaxAttributesReached={isMaxAttributesReached}
          onSelectKey={handleSelectKey}
          onSelectValues={setSelectedValues}
          onAdd={handleAddAttribute}
        />

        <SelectedAttributesList
          attributes={currentAttributes}
          onRemoveAttribute={handleRemoveAttribute}
          onRemoveValue={handleRemoveAttributeValue}
        />
      </CardContent>
    </Card>
  );
}
