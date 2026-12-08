"use client";

import * as React from "react";

import { useWatch } from "react-hook-form";

import { notify } from "@/core/components/custom/notify";
import { useFormApi } from "@/core/components/custom/SmartForm";
import { useAttributes } from "@/core/services/domains/products/products-queries";
import { type ProductAttributeValue } from "@/core/types/entities.types";
import {
  MAX_PRODUCT_ATTRIBUTES,
  type productSchema,
} from "@/core/validation-schema/product";

import {
  isAttributeUsedInVariants,
  isAttributeValueUsedInVariants,
  removeAttributeFromList,
  removeAttributeValueFromList,
  upsertAttributeItem,
} from "./attribute-utils";


/**
 * Encapsulates state, API fetching, and form mutations for `ProductAttributesSection`.
 */
export function useProductAttributesSection() {
  const form = useFormApi<typeof productSchema>();
  const getAllAtts = useAttributes({ enabled: true });

  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [selectedValues, setSelectedValues] = React.useState<
    ProductAttributeValue[]
  >([]);

  const attributesData = getAllAtts.data?.data ?? [];
  const selectedAttrGroup = attributesData.find(
    (item) => item.key === selectedKey,
  );

  const watchedAttributes = useWatch({
    control: form.control,
    name: "attributeList",
  });
  const currentAttributes = watchedAttributes ?? [];
  const attributeListError = form.formState.errors.attributeList?.message;
  const isMaxAttributesReached =
    currentAttributes.length >= MAX_PRODUCT_ATTRIBUTES;

  const handleSelectKey = (val: string) => {
    const existing = currentAttributes.find((att) => att.key === val);
    if (!existing && isMaxAttributesReached) {
      notify.error("حداکثر ۴ ویژگی داینامیک برای هر محصول مجاز است.");
      return;
    }
    setSelectedKey(val);
    setSelectedValues(existing?.values ?? []);
  };

  const handleAddAttribute = () => {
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

    form.setValue("attributeList", nextAttributes, {
      shouldDirty: true,
      shouldValidate: true,
    });

    if (
      !isUpdatingExisting &&
      nextAttributes.length === MAX_PRODUCT_ATTRIBUTES
    ) {
      notify.warning(
        "به سقف مجاز ۴ ویژگی رسیدید؛ امکان افزودن ویژگی پنجم وجود ندارد.",
      );
    }

    setSelectedKey(null);
    setSelectedValues([]);
  };

  const handleRemoveAttribute = (key: string) => {
    const currentVariants = form.getValues("variants") ?? [];
    if (isAttributeUsedInVariants(currentVariants, key)) {
      notify.error(
        "این ویژگی در جدول ترکیب‌ها استفاده شده است و تا زمان حذف از ترکیب‌ها قابل حذف نیست.",
      );
      return;
    }

    form.setValue(
      "attributeList",
      removeAttributeFromList(currentAttributes, key),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );
  };

  const handleRemoveAttributeValue = (
    attrKey: string,
    valueToRemove: string,
  ) => {
    const currentVariants = form.getValues("variants") ?? [];
    if (isAttributeValueUsedInVariants(currentVariants, attrKey, valueToRemove)) {
      notify.error(
        "این مقدار در جدول ترکیب‌ها استفاده شده است و تا زمان تغییر ترکیب‌ها قابل حذف نیست.",
      );
      return;
    }

    form.setValue(
      "attributeList",
      removeAttributeValueFromList(currentAttributes, attrKey, valueToRemove),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );
  };

  return {
    attributesData,
    isLoadingAttributes: getAllAtts.isPending,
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
