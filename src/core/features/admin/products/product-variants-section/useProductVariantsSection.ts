"use client";

import * as React from "react";

import {
  isEmptyArray,
  isNonEmptyArray,
  isNonEmptyObject,
  isNullOrUndefined,
  isUndefined,
} from "@sindresorhus/is";
import { useFieldArray, useWatch } from "react-hook-form";

import { notify } from "@/core/components/custom/notify";
import { useFormApi } from "@/core/components/custom/SmartForm";
import { type productSchema } from "@/core/contracts/product";
import {
  buildVariantFromDraft,
  DUPLICATE_VARIANT_ERROR,
  getVariantSignature,
  hasDraftVariantInput,
  type VariantRowErrors,
} from "@/core/features/admin/products/product-variants-section/variant-utils";
import {
  useVariantsValidationSelector,
  useVariantsValidationStore,
} from "@/core/features/admin/products/product-variants-section/variants-validation-store";

/**
 * Encapsulates draft input state, committed field-array rows, live Zustand validation,
 * and row actions for `ProductVariantsSection`.
 */
export function useProductVariantsSection() {
  const form = useFormApi<typeof productSchema>();
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "variants",
  });

  const rawAttributeList = useWatch({
    control: form.control,
    name: "attributeList",
  });
  const attributeList = React.useMemo(
    () => rawAttributeList ?? [],
    [rawAttributeList],
  );

  const rawColorList = useWatch({ control: form.control, name: "colorList" });
  const colorList = React.useMemo(() => rawColorList ?? [], [rawColorList]);

  const rawWatchedVariants = useWatch({
    control: form.control,
    name: "variants",
  });
  const watchedVariants = React.useMemo(
    () => rawWatchedVariants ?? [],
    [rawWatchedVariants],
  );

  const rootError = useVariantsValidationSelector.useRootError();
  const rowErrors = useVariantsValidationSelector.useRowErrors();
  const showAllErrors = useVariantsValidationSelector.useShowAllErrors();
  const touchedRows = useVariantsValidationSelector.useTouchedRows();
  const draftVariant = useVariantsValidationSelector.useDraftVariant();
  const draftErrors = useVariantsValidationSelector.useDraftErrors();
  const showDraftErrors = useVariantsValidationSelector.useShowDraftErrors();
  const validate = useVariantsValidationSelector.useValidate();
  const validateDraft = useVariantsValidationSelector.useValidateDraft();
  const setDraftField = useVariantsValidationSelector.useSetDraftField();
  const setDraftColor = useVariantsValidationSelector.useSetDraftColor();
  const setDraftAttributes =
    useVariantsValidationSelector.useSetDraftAttributes();
  const markFieldTouched = useVariantsValidationSelector.useMarkFieldTouched();
  const markAllErrorsVisible =
    useVariantsValidationSelector.useMarkAllErrorsVisible();
  const clearShowAllErrors =
    useVariantsValidationSelector.useClearShowAllErrors();
  const markDraftErrorsVisible =
    useVariantsValidationSelector.useMarkDraftErrorsVisible();
  const resetDraft = useVariantsValidationSelector.useResetDraft();
  const shiftTouchedOnRemove =
    useVariantsValidationSelector.useShiftTouchedOnRemove();
  const reset = useVariantsValidationSelector.useReset();

  React.useEffect(() => {
    if (isUndefined(rawWatchedVariants)) return;
    validate(watchedVariants, attributeList, colorList);
    validateDraft(watchedVariants, attributeList, colorList);
  }, [
    rawWatchedVariants,
    watchedVariants,
    attributeList,
    colorList,
    draftVariant,
    validate,
    validateDraft,
  ]);

  React.useEffect(() => {
    return () => reset();
  }, [reset]);

  React.useEffect(() => {
    const currentDraftAttrs =
      useVariantsValidationStore.getState().draftVariant.attributes ?? {};
    const entries = Object.entries(currentDraftAttrs);
    if (isEmptyArray(entries)) return;

    const allowedValues = new Map(
      attributeList.map((att) => [
        att.key,
        new Set(att.values.map((v) => v.value)),
      ]),
    );
    const cleaned = Object.fromEntries(
      entries.filter(([key, val]) => Boolean(allowedValues.get(key)?.has(val))),
    );

    if (
      getVariantSignature(currentDraftAttrs) !== getVariantSignature(cleaned) ||
      Object.keys(currentDraftAttrs).length !== Object.keys(cleaned).length
    ) {
      setDraftAttributes(cleaned);
    }
  }, [attributeList, setDraftAttributes]);

  React.useEffect(() => {
    const currentDraftColor =
      useVariantsValidationStore.getState().draftVariant.color;
    if (isNullOrUndefined(currentDraftColor)) return;

    const stillValid = colorList.some(
      (c) => !isUndefined(c.id) && c.id === currentDraftColor,
    );
    if (!stillValid) {
      setDraftColor(undefined);
    }
  }, [colorList, setDraftColor]);

  const hasDraftInput = React.useMemo(
    () => hasDraftVariantInput(draftVariant, attributeList),
    [draftVariant, attributeList],
  );

  React.useEffect(() => {
    if (
      !hasDraftInput ||
      form.formState.isDirty ||
      form.formState.isSubmitting
    ) {
      return;
    }

    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue =
        "تغییرات ذخیره‌نشده دارید. از این صفحه خارج می‌شوید؟";
      return event.returnValue;
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasDraftInput, form.formState.isDirty, form.formState.isSubmitting]);

  const showDraftRow =
    isNonEmptyArray(attributeList) ||
    isNonEmptyArray(colorList) ||
    isEmptyArray(fields);

  const visibleDraftErrors = React.useMemo(
    () => (showDraftErrors ? draftErrors : {}),
    [showDraftErrors, draftErrors],
  );

  const visibleRowErrors = React.useMemo(() => {
    const visible: Record<number, VariantRowErrors> = {};

    for (const [idxStr, errors] of Object.entries(rowErrors)) {
      const idx = Number(idxStr);
      const touched = touchedRows[idx];
      const next: VariantRowErrors = {};

      if (
        errors.color &&
        (errors.color === DUPLICATE_VARIANT_ERROR || showAllErrors)
      ) {
        next.color = errors.color;
      }

      if (
        errors.attributes &&
        (errors.attributes === DUPLICATE_VARIANT_ERROR || showAllErrors)
      ) {
        next.attributes = errors.attributes;
      }

      if (errors.stock && (showAllErrors || touched?.stock)) {
        next.stock = errors.stock;
      }

      if (errors.basePrice && showAllErrors) {
        next.basePrice = errors.basePrice;
      }

      if (
        errors.discountPercent &&
        (showAllErrors || touched?.discountPercent)
      ) {
        next.discountPercent = errors.discountPercent;
      }

      if (isNonEmptyObject(next)) {
        visible[idx] = next;
      }
    }

    return visible;
  }, [rowErrors, showAllErrors, touchedRows]);

  const handleFieldTouch = (
    rowIndex: number,
    field: keyof VariantRowErrors,
  ) => {
    // Required-field errors only appear on add (+) or submit, never on blur.
    if (field === "attributes" || field === "basePrice" || field === "color") {
      return;
    }
    markFieldTouched(rowIndex, field);
  };

  const handleAddVariant = () => {
    const latestVariants = form.getValues("variants") ?? [];
    const latestAttributes = form.getValues("attributeList") ?? [];
    const latestColors = form.getValues("colorList") ?? [];

    if (
      isEmptyArray(latestAttributes) &&
      isEmptyArray(latestColors) &&
      latestVariants.length >= 1
    ) {
      notify.error("برای محصول بدون ویژگی و رنگ فقط یک ترکیب ساده مجاز است.");
      return;
    }

    const isDraftValid = validateDraft(
      latestVariants,
      latestAttributes,
      latestColors,
    );
    if (!isDraftValid) {
      markDraftErrorsVisible();
      notify.error("لطفاً فیلدهای الزامی ترکیب جدید را تکمیل کنید.");
      return;
    }

    const areCommittedRowsValid = validate(
      latestVariants,
      latestAttributes,
      latestColors,
    );
    if (isNonEmptyArray(latestVariants) && !areCommittedRowsValid) {
      markAllErrorsVisible();
      notify.error("ابتدا خطاهای ردیف‌های فعلی را برطرف کنید.");
      return;
    }

    const currentDraft = useVariantsValidationStore.getState().draftVariant;
    append(buildVariantFromDraft(currentDraft, latestAttributes));

    resetDraft();
    clearShowAllErrors();
  };

  const handleRemoveVariant = (index: number) => {
    if (fields.length <= 1) {
      clearShowAllErrors();
    }
    remove(index);
    shiftTouchedOnRemove(index);
  };

  return {
    control: form.control,
    fields,
    attributeList,
    colorList,
    watchedVariants,
    rowErrors: visibleRowErrors,
    variantsRootMessage:
      isNonEmptyArray(watchedVariants) &&
        (showAllErrors ||
          (isEmptyArray(attributeList) &&
            isEmptyArray(colorList) &&
            watchedVariants.length > 1))
        ? rootError
        : undefined,
    showDraftRow,
    draftVariant,
    draftErrors: visibleDraftErrors,
    setDraftField,
    setDraftColor,
    setDraftAttributes,
    onFieldTouch: handleFieldTouch,
    handleAddVariant,
    handleRemoveVariant,
  };
}