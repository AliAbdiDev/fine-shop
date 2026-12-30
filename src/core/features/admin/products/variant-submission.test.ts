import { beforeEach, describe, expect, it, vi } from "vitest";

import { type ProductFormValues } from "@/core/contracts/product";
import { useVariantsValidationStore } from "@/core/features/admin/products/product-variants-section/variants-validation-store";

import { resolveVariantSubmission } from "./useProductPageHooks";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  useSearchParams: vi.fn(),
}));

vi.mock("@/core/components/custom/notify", () => ({
  notify: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("@/core/services/domains/categories/categories-queries", () => ({
  useCategoriesInfiniteSelect: vi.fn(),
}));

vi.mock("@/core/services/domains/products/products-queries", () => ({
  useColors: vi.fn(),
  useCreateProduct: vi.fn(),
  useEditProduct: vi.fn(),
  useProductDetail: vi.fn(),
  useUploadProductImage: vi.fn(),
}));

const makeFormValues = (
  overrides: Partial<ProductFormValues> = {},
): ProductFormValues => ({
  title: "محصول تست",
  category: "1",
  isAvailable: true,
  attributeList: [],
  colorList: [],
  variants: [],
  description: 'توضیحات تست',
  ...overrides,
});

const attributesFixture: NonNullable<ProductFormValues["attributeList"]> = [
  {
    key: "size",
    label: "سایز",
    values: [
      { label: "ایکس لارج", value: "xl" },
      { label: "مدیوم", value: "md" },
    ],
  },
];

const colorsFixture: NonNullable<ProductFormValues["colorList"]> = [
  { id: 1, label: "قرمز", value: "red", hex: "#ff0000" },
  { id: 2, label: "آبی", value: "blue", hex: "#0000ff" },
];

describe("resolveVariantSubmission", () => {
  beforeEach(() => {
    useVariantsValidationStore.getState().reset();
  });

  describe("branch 1: variants array is empty", () => {
    it("commits valid simple draft as the first variant with normalized numbers", () => {
      const store = useVariantsValidationStore.getState();
      store.setDraftField("stock", "5");
      store.setDraftField("basePrice", "100000");
      store.setDraftField("discountPercent", "");

      const result = resolveVariantSubmission(makeFormValues());

      expect(result).toEqual({
        variants: [
          {
            stock: 5,
            basePrice: 100000,
            discountPercent: undefined,
            color: undefined,
            attributes: {},
          },
        ],
      });
    });

    it("strips stale attributes when committing valid draft on attribute/color product", () => {
      const store = useVariantsValidationStore.getState();
      store.setDraftField("stock", "3");
      store.setDraftField("basePrice", "250000");
      store.setDraftField("discountPercent", "10");
      store.setDraftColor(1);
      store.setDraftAttributes({ size: "xl", staleKey: "staleValue" });

      const result = resolveVariantSubmission(
        makeFormValues({
          attributeList: attributesFixture,
          colorList: colorsFixture,
        }),
      );

      expect(result).toEqual({
        variants: [
          {
            stock: 3,
            basePrice: 250000,
            discountPercent: 10,
            color: 1,
            attributes: { size: "xl" },
          },
        ],
      });
    });

    it("returns fixErrors and sets showDraftErrors when draft is invalid", () => {
      const result = resolveVariantSubmission(makeFormValues());

      expect(result).toEqual({
        error: "لطفاً خطاهای بخش ترکیب‌ها و قیمت‌گذاری را برطرف کنید.",
      });
      expect(useVariantsValidationStore.getState().showDraftErrors).toBe(true);
    });
  });

  describe("branch 2: variants non-empty and draft has user input", () => {
    it("returns incompleteDraft and sets showDraftErrors when draft is incomplete", () => {
      const store = useVariantsValidationStore.getState();
      store.setDraftField("stock", "3");

      const result = resolveVariantSubmission(
        makeFormValues({
          attributeList: attributesFixture,
          colorList: colorsFixture,
          variants: [
            {
              stock: 10,
              basePrice: 100000,
              color: 1,
              attributes: { size: "xl" },
            },
          ],
        }),
      );

      expect(result).toEqual({
        error:
          "ترکیب موجود در ردیف ورود ناقص است؛ ابتدا آن را اصلاح و با دکمه افزودن ثبت کنید.",
      });
      expect(useVariantsValidationStore.getState().showDraftErrors).toBe(true);
    });

    it("returns incompleteDraft and sets showDraftErrors when draft duplicates an existing variant", () => {
      const store = useVariantsValidationStore.getState();
      store.setDraftField("stock", "4");
      store.setDraftField("basePrice", "150000");
      store.setDraftColor(1);
      store.setDraftAttributes({ size: "xl" });

      const result = resolveVariantSubmission(
        makeFormValues({
          attributeList: attributesFixture,
          colorList: colorsFixture,
          variants: [
            {
              stock: 10,
              basePrice: 100000,
              color: 1,
              attributes: { size: "xl" },
            },
          ],
        }),
      );

      expect(result).toEqual({
        error:
          "ترکیب موجود در ردیف ورود ناقص است؛ ابتدا آن را اصلاح و با دکمه افزودن ثبت کنید.",
      });
      expect(useVariantsValidationStore.getState().showDraftErrors).toBe(true);
    });

    it("returns unaddedDraft when draft is complete and valid but not added to list", () => {
      const store = useVariantsValidationStore.getState();
      store.setDraftField("stock", "4");
      store.setDraftField("basePrice", "150000");
      store.setDraftColor(2);
      store.setDraftAttributes({ size: "md" });

      const result = resolveVariantSubmission(
        makeFormValues({
          attributeList: attributesFixture,
          colorList: colorsFixture,
          variants: [
            {
              stock: 10,
              basePrice: 100000,
              color: 1,
              attributes: { size: "xl" },
            },
          ],
        }),
      );

      expect(result).toEqual({
        error:
          "ترکیب موجود در ردیف ورود هنوز با دکمه افزودن (+) به لیست اضافه نشده است.",
      });
    });
  });

  describe("branch 3: variants non-empty and draft is empty or stale", () => {
    it("returns fixErrors and sets showAllErrors when committed variants have errors", () => {
      const result = resolveVariantSubmission(
        makeFormValues({
          attributeList: attributesFixture,
          colorList: colorsFixture,
          variants: [
            {
              stock: 10,
              basePrice: 0,
              color: 1,
              attributes: { size: "xl" },
            },
          ],
        }),
      );

      expect(result).toEqual({
        error: "لطفاً خطاهای بخش ترکیب‌ها و قیمت‌گذاری را برطرف کنید.",
      });
      const state = useVariantsValidationStore.getState();
      expect(state.showAllErrors).toBe(true);
      expect(state.isValid).toBe(false);
    });

    it("returns committed variants when all are valid and draft is empty", () => {
      const committed: ProductFormValues["variants"] = [
        {
          stock: 10,
          basePrice: 100000,
          color: 1,
          attributes: { size: "xl" },
        },
      ];

      const result = resolveVariantSubmission(
        makeFormValues({
          attributeList: attributesFixture,
          colorList: colorsFixture,
          variants: committed,
        }),
      );

      expect(result).toEqual({ variants: committed });
    });

    it("returns committed variants when draft only contains stale attributes not in attributeList", () => {
      const store = useVariantsValidationStore.getState();
      store.setDraftAttributes({ staleKey: "oldValue", size: "xxl" });

      const committed: ProductFormValues["variants"] = [
        {
          stock: 10,
          basePrice: 100000,
          color: 1,
          attributes: { size: "xl" },
        },
      ];

      const result = resolveVariantSubmission(
        makeFormValues({
          attributeList: attributesFixture,
          colorList: colorsFixture,
          variants: committed,
        }),
      );

      expect(result).toEqual({ variants: committed });
    });
  });
});

describe("useVariantsValidationStore.shiftTouchedOnRemove", () => {
  beforeEach(() => {
    useVariantsValidationStore.getState().reset();
  });

  const seedTouchedRows = () => {
    const store = useVariantsValidationStore.getState();
    store.markFieldTouched(0, "stock");
    store.markFieldTouched(1, "basePrice");
    store.markFieldTouched(2, "discountPercent");
  };

  it("drops index 0 and shifts indices 1 and 2 down when removing first row", () => {
    seedTouchedRows();

    useVariantsValidationStore.getState().shiftTouchedOnRemove(0);

    expect(useVariantsValidationStore.getState().touchedRows).toEqual({
      0: { basePrice: true },
      1: { discountPercent: true },
    });
  });

  it("keeps index 0, drops index 1, and shifts index 2 to 1 when removing middle row", () => {
    seedTouchedRows();

    useVariantsValidationStore.getState().shiftTouchedOnRemove(1);

    expect(useVariantsValidationStore.getState().touchedRows).toEqual({
      0: { stock: true },
      1: { discountPercent: true },
    });
  });

  it("keeps indices 0 and 1 intact and drops index 2 when removing last row", () => {
    seedTouchedRows();

    useVariantsValidationStore.getState().shiftTouchedOnRemove(2);

    expect(useVariantsValidationStore.getState().touchedRows).toEqual({
      0: { stock: true },
      1: { basePrice: true },
    });
  });
});
