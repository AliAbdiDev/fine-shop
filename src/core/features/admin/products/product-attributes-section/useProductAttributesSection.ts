"use client";

import * as React from "react";

import { useWatch } from "react-hook-form";
import { type z } from "zod";

import { notify } from "@/core/components/custom/notify";
import { useFormApi } from "@/core/components/custom/SmartForm";
import {
  MAX_PRODUCT_ATTRIBUTES,
  type productSchema,
} from "@/core/features/admin/shared/product-schema";
import { useAttributes } from "@/core/services/domains/products/products-queries";
import { type ProductAttributes, type ProductAttributeValue } from "@/core/types/entities.types";

import {
  removeAttributeFromList,
  removeAttributeValueFromList,
  upsertAttributeItem,
} from "./attribute-utils";

type ProductFormValues = z.infer<typeof productSchema>;
type VariantWithAttributes = { attributes?: Record<string, string> };

function isAttributeUsedInVariants(
  variants: VariantWithAttributes[],
  key: string,
): boolean {
  return variants.some((v) => Boolean(v.attributes?.[key]));
}

function isAttributeValueUsedInVariants(
  variants: VariantWithAttributes[],
  attrKey: string,
  value: string,
): boolean {
  return variants.some((v) => v.attributes?.[attrKey] === value);
}

export function useProductAttributesSection() {
  const form = useFormApi<typeof productSchema>();
  const { data, isPending } = useAttributes({ enabled: true });
  const attributesData = data?.data ?? [];

  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [selectedValues, setSelectedValues] = React.useState<
    ProductAttributeValue[]
  >([]);

  const watchedAttributes = useWatch({
    control: form.control,
    name: "attributeList",
  });
  const currentAttributes: ProductAttributes = React.useMemo(
    () => watchedAttributes ?? [],
    [watchedAttributes],
  );
  const attributeListError = form.formState.errors.attributeList?.message;
  const isMaxAttributesReached =
    currentAttributes.length >= MAX_PRODUCT_ATTRIBUTES;

  const selectedAttrGroup = React.useMemo(
    () =>
      selectedKey
        ? attributesData.find((item) => item.key === selectedKey)
        : undefined,
    [attributesData, selectedKey],
  );

  const setAttributes = React.useCallback(
    (next: ProductFormValues["attributeList"]) => {
      form.setValue("attributeList", next, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
    [form],
  );

  const resetDraft = React.useCallback(() => {
    setSelectedKey(null);
    setSelectedValues([]);
  }, []);

  const handleSelectKey = React.useCallback(
    (val: string) => {
      const existing = currentAttributes.find((att) => att.key === val);
      if (!existing && isMaxAttributesReached) {
        notify.error("حداکثر ۴ ویژگی داینامیک برای هر محصول مجاز است.");
        return;
      }
      setSelectedKey(val);
      setSelectedValues(existing?.values ?? []);
    },
    [currentAttributes, isMaxAttributesReached],
  );

  const handleAddAttribute = React.useCallback(() => {
    if (!selectedKey) {
      notify.error("نام ویژگی را انتخاب کنید.");
      return;
    }

    const isUpdatingExisting = currentAttributes.some(
      (att) => att.key === selectedKey,
    );
    if (!isUpdatingExisting && isMaxAttributesReached) {
      notify.error("حداکثر ۴ ویژگی داینامیک برای هر محصول مجاز است.");
      return;
    }

    if (selectedValues.length === 0) {
      notify.error("حداقل یک مقدار برای ویژگی انتخاب کنید.");
      return;
    }

    const nextAttributes = upsertAttributeItem(
      currentAttributes,
      selectedKey,
      selectedAttrGroup?.label ?? selectedKey,
      selectedValues,
    );
    setAttributes(nextAttributes);

    if (
      !isUpdatingExisting &&
      nextAttributes.length === MAX_PRODUCT_ATTRIBUTES
    ) {
      notify.warning(
        "به سقف مجاز ۴ ویژگی رسیدید؛ امکان افزودن ویژگی پنجم وجود ندارد.",
      );
    }

    resetDraft();
  }, [
    currentAttributes,
    selectedKey,
    selectedValues,
    selectedAttrGroup,
    isMaxAttributesReached,
    setAttributes,
    resetDraft,
  ]);

  const handleRemoveAttribute = React.useCallback(
    (key: string) => {
      const currentVariants = form.getValues("variants") ?? [];
      if (isAttributeUsedInVariants(currentVariants, key)) {
        notify.error(
          "این ویژگی در جدول ترکیب‌ها استفاده شده است و تا زمان حذف از ترکیب‌ها قابل حذف نیست.",
        );
        return;
      }
      setAttributes(removeAttributeFromList(currentAttributes, key));
    },
    [currentAttributes, form, setAttributes],
  );

  const handleRemoveAttributeValue = React.useCallback(
    (attrKey: string, valueToRemove: string) => {
      const currentVariants = form.getValues("variants") ?? [];
      if (
        isAttributeValueUsedInVariants(currentVariants, attrKey, valueToRemove)
      ) {
        notify.error(
          "این مقدار در جدول ترکیب‌ها استفاده شده است و تا زمان تغییر ترکیب‌ها قابل حذف نیست.",
        );
        return;
      }
      setAttributes(
        removeAttributeValueFromList(currentAttributes, attrKey, valueToRemove),
      );
    },
    [currentAttributes, form, setAttributes],
  );

  return {
    attributesData,
    isLoadingAttributes: isPending,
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
  };
}