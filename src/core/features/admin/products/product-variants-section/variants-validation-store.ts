import { createSelectorHooks } from "auto-zustand-selectors-hook";
import { create } from "zustand";

import {
  type ProductColorOption,
  type ProductFormValues,
} from "@/core/contracts/product";
import { type EntityId } from "@/core/types/entities.types";

import {
  type AttributeDefinition,
  EMPTY_DRAFT_VARIANT,
  validateDraftVariant,
  type VariantItemInput,
  type VariantRowErrors,
  validateVariants,
} from "./variant-utils";

type TouchedVariantRows = Record<
  number,
  Partial<Record<keyof VariantRowErrors, boolean>>
>;

type VariantsValidationStore = {
  rootError: string | undefined;
  rowErrors: Record<number, VariantRowErrors>;
  isValid: boolean;
  showAllErrors: boolean;
  touchedRows: TouchedVariantRows;
  draftVariant: VariantItemInput;
  draftErrors: VariantRowErrors;
  showDraftErrors: boolean;
  validate: (
    variants: ProductFormValues["variants"],
    attributeList: AttributeDefinition[],
    colorList: ProductColorOption[],
  ) => boolean;
  validateDraft: (
    committedVariants: ProductFormValues["variants"],
    attributeList: AttributeDefinition[],
    colorList: ProductColorOption[],
  ) => boolean;
  setDraftField: (
    field: "stock" | "basePrice" | "discountPercent",
    value: string,
  ) => void;
  setDraftColor: (color: EntityId | undefined) => void;
  setDraftAttributes: (attributes: Record<string, string>) => void;
  markFieldTouched: (rowIndex: number, field: keyof VariantRowErrors) => void;
  markAllErrorsVisible: () => void;
  clearShowAllErrors: () => void;
  markDraftErrorsVisible: () => void;
  resetDraft: () => void;
  shiftTouchedOnRemove: (removedIndex: number) => void;
  reset: () => void;
};

export const useVariantsValidationStore = create<VariantsValidationStore>(
  (set, get) => ({
    rootError: undefined,
    rowErrors: {},
    isValid: true,
    showAllErrors: false,
    touchedRows: {},
    draftVariant: EMPTY_DRAFT_VARIANT,
    draftErrors: {},
    showDraftErrors: false,

    validate: (variants, attributeList, colorList) => {
      const result = validateVariants(variants, attributeList, colorList);
      set(result);
      return result.isValid;
    },

    validateDraft: (committedVariants, attributeList, colorList) => {
      const result = validateDraftVariant(
        get().draftVariant,
        committedVariants,
        attributeList,
        colorList,
      );
      set({ draftErrors: result.errors });
      return result.isValid;
    },

    setDraftField: (field, value) =>
      set((state) => ({
        draftVariant: {
          ...state.draftVariant,
          [field]: value,
        },
      })),

    setDraftColor: (color) =>
      set((state) => ({
        draftVariant: {
          ...state.draftVariant,
          color,
        },
      })),

    setDraftAttributes: (attributes) =>
      set((state) => ({
        draftVariant: {
          ...state.draftVariant,
          attributes,
        },
      })),

    markFieldTouched: (rowIndex, field) =>
      set((state) => ({
        touchedRows: {
          ...state.touchedRows,
          [rowIndex]: {
            ...state.touchedRows[rowIndex],
            [field]: true,
          },
        },
      })),

    markAllErrorsVisible: () => set({ showAllErrors: true }),

    clearShowAllErrors: () => set({ showAllErrors: false }),

    markDraftErrorsVisible: () => set({ showDraftErrors: true }),

    resetDraft: () =>
      set({
        draftVariant: EMPTY_DRAFT_VARIANT,
        draftErrors: {},
        showDraftErrors: false,
      }),

    shiftTouchedOnRemove: (removedIndex) =>
      set((state) => {
        const next: TouchedVariantRows = {};
        for (const [idxStr, row] of Object.entries(state.touchedRows)) {
          const idx = Number(idxStr);
          if (idx < removedIndex) {
            next[idx] = row;
          } else if (idx > removedIndex) {
            next[idx - 1] = row;
          }
        }
        return { touchedRows: next };
      }),

    reset: () =>
      set({
        rootError: undefined,
        rowErrors: {},
        isValid: true,
        showAllErrors: false,
        touchedRows: {},
        draftVariant: EMPTY_DRAFT_VARIANT,
        draftErrors: {},
        showDraftErrors: false,
      }),
  }),
);

export const useVariantsValidationSelector = createSelectorHooks(
  useVariantsValidationStore,
);