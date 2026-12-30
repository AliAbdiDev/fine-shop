import { describe, expect, it } from "vitest";

import {
  type ProductColorOption,
  type ProductFormValues,
} from "@/core/contracts/product";

import {
  type AttributeDefinition,
  buildVariantFromDraft,
  DUPLICATE_VARIANT_ERROR,
  EMPTY_DRAFT_VARIANT,
  getVariantSignature,
  hasDraftVariantInput,
  validateDraftVariant,
  validateVariants,
  type VariantItemInput,
} from "./variant-utils";

const attributesFixture: AttributeDefinition[] = [
  {
    key: "size",
    label: "سایز",
    values: [
      { label: "ایکس لارج", value: "xl" },
      { label: "مدیوم", value: "md" },
    ],
  },
  {
    key: "gender",
    label: "جنسیت",
    values: [
      { label: "زنانه", value: "women" },
      { label: "مردانه", value: "men" },
    ],
  },
];

const colorsFixture: ProductColorOption[] = [
  { id: 1, label: "قرمز", value: "red", hex: "#ff0000" },
  { id: 2, label: "آبی", value: "blue", hex: "#0000ff" },
];

const makeVariant = (
  overrides: Partial<VariantItemInput> = {},
): VariantItemInput => ({
  stock: 10,
  basePrice: 100000,
  discountPercent: undefined,
  color: undefined,
  attributes: {},
  ...overrides,
});

describe("getVariantSignature", () => {
  it("produces identical signatures regardless of attribute key order", () => {
    const sigA = getVariantSignature({ size: "xl", gender: "women" }, 5);
    const sigB = getVariantSignature({ gender: "women", size: "xl" }, 5);

    expect(sigA).toBe("gender:women|size:xl|c:5");
    expect(sigB).toBe("gender:women|size:xl|c:5");
  });

  it("ignores empty attribute values and undefined or null colorId", () => {
    expect(
      getVariantSignature({ size: "xl", gender: "" }, undefined),
    ).toBe("size:xl");
    expect(getVariantSignature({ size: "xl", gender: "" }, null)).toBe(
      "size:xl",
    );
    expect(getVariantSignature({}, undefined)).toBe("");
  });

  it("ignores stale attribute keys and values not present in allowedValues", () => {
    const allowedValues = new Map<string, Set<string>>([
      ["size", new Set(["xl", "md"])],
      ["gender", new Set(["women", "men"])],
    ]);

    const sig = getVariantSignature(
      { size: "xxl", gender: "women", material: "cotton" },
      2,
      allowedValues,
    );

    expect(sig).toBe("gender:women|c:2");
  });
});

describe("stock, basePrice, and optional discountPercent validation", () => {
  it("rejects empty, undefined, negative, and decimal stock values", () => {
    const invalidStocks: Array<VariantItemInput["stock"]> = [
      "",
      undefined,
      -1,
      1.5,
      "2.5",
    ];

    for (const stock of invalidStocks) {
      const result = validateDraftVariant(
        makeVariant({ stock }),
        [],
        [],
        [],
      );

      expect(result.isValid).toBe(false);
      expect(result.errors.stock).toBe(
        "تعداد موجودی باید عدد صحیح و غیرمنفی باشد",
      );
    }
  });

  it("accepts zero and positive integer string stock values", () => {
    expect(
      validateDraftVariant(makeVariant({ stock: 0 }), [], [], []).isValid,
    ).toBe(true);
    expect(
      validateDraftVariant(makeVariant({ stock: "10" }), [], [], []).isValid,
    ).toBe(true);
  });

  it("rejects empty, undefined, zero, and negative basePrice values", () => {
    const invalidPrices: Array<VariantItemInput["basePrice"]> = [
      "",
      undefined,
      0,
      "0",
      -500,
    ];

    for (const basePrice of invalidPrices) {
      const result = validateDraftVariant(
        makeVariant({ basePrice }),
        [],
        [],
        [],
      );

      expect(result.isValid).toBe(false);
      expect(result.errors.basePrice).toBe(
        "قیمت پایه باید عددی معتبر و بزرگتر از صفر باشد",
      );
    }
  });

  it("allows empty and undefined discountPercent", () => {
    expect(
      validateDraftVariant(
        makeVariant({ discountPercent: "" }),
        [],
        [],
        [],
      ).errors.discountPercent,
    ).toBeUndefined();
    expect(
      validateDraftVariant(
        makeVariant({ discountPercent: undefined }),
        [],
        [],
        [],
      ).errors.discountPercent,
    ).toBeUndefined();
  });
});

describe("conditional attribute and color requirements", () => {
  it("requires valid attributes when attributeList is non-empty and colorList is empty", () => {
    const missingAttrs = validateDraftVariant(
      makeVariant({ attributes: {} }),
      [],
      attributesFixture,
      [],
    );
    expect(missingAttrs.isValid).toBe(false);
    expect(missingAttrs.errors.attributes).toBe(
      "حداقل یک ویژگی برای این ترکیب انتخاب کنید",
    );

    const staleAttrs = validateDraftVariant(
      makeVariant({ attributes: { unknown: "val", size: "xxl" } }),
      [],
      attributesFixture,
      [],
    );
    expect(staleAttrs.isValid).toBe(false);
    expect(staleAttrs.errors.attributes).toBe(
      "حداقل یک ویژگی برای این ترکیب انتخاب کنید",
    );

    const validAttrs = validateDraftVariant(
      makeVariant({ attributes: { size: "xl" } }),
      [],
      attributesFixture,
      [],
    );
    expect(validAttrs.isValid).toBe(true);
  });

  it("requires a valid listed color when colorList is non-empty and attributeList is empty", () => {
    const missingColor = validateDraftVariant(
      makeVariant({ color: undefined }),
      [],
      [],
      colorsFixture,
    );
    expect(missingColor.isValid).toBe(false);
    expect(missingColor.errors.color).toBe("رنگ را انتخاب کنید");

    const disallowedColor = validateDraftVariant(
      makeVariant({ color: 999 }),
      [],
      [],
      colorsFixture,
    );
    expect(disallowedColor.isValid).toBe(false);
    expect(disallowedColor.errors.color).toBe(
      "رنگ انتخاب‌شده در لیست رنگ‌های محصول نیست",
    );

    const validColor = validateDraftVariant(
      makeVariant({ color: 1 }),
      [],
      [],
      colorsFixture,
    );
    expect(validColor.isValid).toBe(true);
  });

  it("requires both attribute and color when both lists are non-empty", () => {
    const missingColor = validateDraftVariant(
      makeVariant({ attributes: { size: "xl" }, color: undefined }),
      [],
      attributesFixture,
      colorsFixture,
    );
    expect(missingColor.isValid).toBe(false);
    expect(missingColor.errors.color).toBe("رنگ را انتخاب کنید");
    expect(missingColor.errors.attributes).toBeUndefined();

    const missingAttr = validateDraftVariant(
      makeVariant({ attributes: {}, color: 1 }),
      [],
      attributesFixture,
      colorsFixture,
    );
    expect(missingAttr.isValid).toBe(false);
    expect(missingAttr.errors.attributes).toBe(
      "حداقل یک ویژگی برای این ترکیب انتخاب کنید",
    );
    expect(missingAttr.errors.color).toBeUndefined();

    const validBoth = validateDraftVariant(
      makeVariant({ attributes: { size: "xl", gender: "women" }, color: 1 }),
      [],
      attributesFixture,
      colorsFixture,
    );
    expect(validBoth.isValid).toBe(true);
  });
});

describe("simple product (no attributes, no colors)", () => {
  it("fails with rootError when variants array is empty", () => {
    const result = validateVariants([], [], []);

    expect(result.isValid).toBe(false);
    expect(result.rootError).toBe("ثبت حداقل یک ترکیب برای محصول الزامی است");
    expect(result.rowErrors).toEqual({});
  });

  it("passes with a single valid variant", () => {
    const result = validateVariants(
      [makeVariant({ stock: 5, basePrice: 120000, discountPercent: 10 })],
      [],
      [],
    );

    expect(result.isValid).toBe(true);
    expect(result.rootError).toBeUndefined();
    expect(result.rowErrors).toEqual({});
  });

  it("blocks a second variant on a simple product with rootError", () => {
    const result = validateVariants(
      [
        makeVariant({ stock: 5, basePrice: 120000 }),
        makeVariant({ stock: 3, basePrice: 150000 }),
      ],
      [],
      [],
    );

    expect(result.isValid).toBe(false);
    expect(result.rootError).toBe(
      "برای محصول بدون ویژگی و رنگ فقط یک ترکیب ساده مجاز است",
    );
    expect(result.rowErrors).toEqual({});
  });
});

describe("combined (attributes, color) uniqueness", () => {
  it("allows same attributes when combined with different colors", () => {
    const variants: ProductFormValues["variants"] = [
      makeVariant({ attributes: { size: "xl", gender: "women" }, color: 1 }),
      makeVariant({ attributes: { size: "xl", gender: "women" }, color: 2 }),
    ];

    const result = validateVariants(variants, attributesFixture, colorsFixture);

    expect(result.isValid).toBe(true);
    expect(result.rowErrors).toEqual({});
  });

  it("rejects duplicate attribute + color combination regardless of key order", () => {
    const variants: ProductFormValues["variants"] = [
      makeVariant({ attributes: { size: "xl", gender: "women" }, color: 1 }),
      makeVariant({ attributes: { gender: "women", size: "xl" }, color: 1 }),
    ];

    const listResult = validateVariants(
      variants,
      attributesFixture,
      colorsFixture,
    );
    expect(listResult.isValid).toBe(false);
    expect(listResult.rowErrors[0]).toBeUndefined();
    expect(listResult.rowErrors[1]?.attributes).toBe(DUPLICATE_VARIANT_ERROR);

    const draftResult = validateDraftVariant(
      makeVariant({ attributes: { gender: "women", size: "xl" }, color: 1 }),
      [variants[0]],
      attributesFixture,
      colorsFixture,
    );
    expect(draftResult.isValid).toBe(false);
    expect(draftResult.errors.attributes).toBe(DUPLICATE_VARIANT_ERROR);
  });
});

describe("color-only product uniqueness", () => {
  it("rejects duplicate color on row index 1 and in draft validation", () => {
    const variants: ProductFormValues["variants"] = [
      makeVariant({ color: 1 }),
      makeVariant({ color: 1 }),
    ];

    const listResult = validateVariants(variants, [], colorsFixture);
    expect(listResult.isValid).toBe(false);
    expect(listResult.rowErrors[0]).toBeUndefined();
    expect(listResult.rowErrors[1]?.color).toBe(DUPLICATE_VARIANT_ERROR);

    const draftResult = validateDraftVariant(
      makeVariant({ color: 1 }),
      [variants[0]],
      [],
      colorsFixture,
    );
    expect(draftResult.isValid).toBe(false);
    expect(draftResult.errors.color).toBe(DUPLICATE_VARIANT_ERROR);
  });

  it("accepts distinct colors when attributeList is empty", () => {
    const result = validateVariants(
      [makeVariant({ color: 1 }), makeVariant({ color: 2 })],
      [],
      colorsFixture,
    );

    expect(result.isValid).toBe(true);
    expect(result.rowErrors).toEqual({});
  });
});

describe("discountPercent boundaries (1..100 and empty)", () => {
  it("accepts empty, undefined, 1, 15, and 100 on sufficient basePrice", () => {
    const validCases: Array<{
      basePrice: number;
      discountPercent: VariantItemInput["discountPercent"];
    }> = [
      { basePrice: 1000, discountPercent: "" },
      { basePrice: 1000, discountPercent: undefined },
      { basePrice: 1000, discountPercent: 1 },
      { basePrice: 1000, discountPercent: 15 },
      { basePrice: 1000, discountPercent: 100 },
    ];

    for (const testCase of validCases) {
      const result = validateDraftVariant(
        makeVariant(testCase),
        [],
        [],
        [],
      );
      expect(result.isValid).toBe(true);
      expect(result.errors.discountPercent).toBeUndefined();
    }
  });

  it("rejects 0, -1, 101, and fractional discountPercent values", () => {
    const invalidPercents: Array<VariantItemInput["discountPercent"]> = [
      0,
      -1,
      101,
      12.5,
      "abc",
    ];

    for (const discountPercent of invalidPercents) {
      const result = validateDraftVariant(
        makeVariant({ basePrice: 100000, discountPercent }),
        [],
        [],
        [],
      );
      expect(result.isValid).toBe(false);
      expect(result.errors.discountPercent).toBe(
        "درصد تخفیف باید عدد صحیح بین ۱ تا ۱۰۰ باشد",
      );
    }
  });

  it("rejects 1..100 discountPercent when rounded final price equals basePrice", () => {
    const result = validateDraftVariant(
      makeVariant({ basePrice: 50, discountPercent: 1 }),
      [],
      [],
      [],
    );

    expect(result.isValid).toBe(false);
    expect(result.errors.discountPercent).toBe(
      "این درصد تخفیف قیمت نهایی معتبری ایجاد نمی‌کند؛ درصد تخفیف را بیشتر کنید یا قیمت پایه را افزایش دهید",
    );
  });
});

describe("buildVariantFromDraft and hasDraftVariantInput", () => {
  it("strips unknown or empty attributes and normalizes numeric fields", () => {
    const built = buildVariantFromDraft(
      {
        stock: "5",
        basePrice: "100000",
        discountPercent: "",
        color: 1,
        attributes: {
          size: "xl",
          gender: "",
          staleKey: "staleValue",
        },
      },
      attributesFixture,
    );

    expect(built).toEqual({
      stock: 5,
      basePrice: 100000,
      discountPercent: undefined,
      color: 1,
      attributes: { size: "xl" },
    });
  });

  it("clears all attributes when attributeList is empty and parses discountPercent", () => {
    const built = buildVariantFromDraft(
      {
        stock: "2",
        basePrice: "50000",
        discountPercent: "20",
        color: undefined,
        attributes: { size: "xl" },
      },
      [],
    );

    expect(built).toEqual({
      stock: 2,
      basePrice: 50000,
      discountPercent: 20,
      color: undefined,
      attributes: {},
    });

    const whitespaceDiscount = buildVariantFromDraft(
      {
        stock: "2",
        basePrice: "50000",
        discountPercent: "   ",
        color: undefined,
        attributes: {},
      },
      [],
    );
    expect(whitespaceDiscount.discountPercent).toBeUndefined();
  });

  it("ignores empty draft and stale attribute keys/values in hasDraftVariantInput", () => {
    expect(hasDraftVariantInput(EMPTY_DRAFT_VARIANT, attributesFixture)).toBe(
      false,
    );

    expect(
      hasDraftVariantInput(
        {
          stock: "",
          basePrice: "",
          discountPercent: "",
          color: undefined,
          attributes: { staleKey: "foo", size: "xxl", gender: "" },
        },
        attributesFixture,
      ),
    ).toBe(false);
  });

  it("returns true in hasDraftVariantInput when any valid field or color is entered", () => {
    expect(
      hasDraftVariantInput(
        { ...EMPTY_DRAFT_VARIANT, stock: "1" },
        attributesFixture,
      ),
    ).toBe(true);
    expect(
      hasDraftVariantInput(
        { ...EMPTY_DRAFT_VARIANT, basePrice: "5000" },
        attributesFixture,
      ),
    ).toBe(true);
    expect(
      hasDraftVariantInput(
        { ...EMPTY_DRAFT_VARIANT, discountPercent: "10" },
        attributesFixture,
      ),
    ).toBe(true);
    expect(
      hasDraftVariantInput(
        { ...EMPTY_DRAFT_VARIANT, attributes: { size: "xl" } },
        attributesFixture,
      ),
    ).toBe(true);
    expect(
      hasDraftVariantInput(
        { ...EMPTY_DRAFT_VARIANT, color: 1 },
        attributesFixture,
      ),
    ).toBe(true);
  });
});

describe("row independence", () => {
  it("validates distinct rows with different prices, discounts, and stocks independently", () => {
    const result = validateVariants(
      [
        makeVariant({
          attributes: { size: "xl" },
          color: 1,
          stock: 12,
          basePrice: 200000,
          discountPercent: 20,
        }),
        makeVariant({
          attributes: { size: "md" },
          color: 2,
          stock: 0,
          basePrice: 150000,
          discountPercent: undefined,
        }),
      ],
      attributesFixture,
      colorsFixture,
    );

    expect(result.isValid).toBe(true);
    expect(result.rootError).toBeUndefined();
    expect(result.rowErrors).toEqual({});
  });
});
