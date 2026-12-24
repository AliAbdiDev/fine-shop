import { describe, expect, it } from "vitest";

import {
  productDetailToForm,
  productFormToCreatePayload,
  productFormToUpdatePayload,
} from "./mappers";
import { type ProductFormValues } from "./schema";
import { type ProductDetailResponse } from "./types";

const makeFormValues = (
  overrides: Partial<ProductFormValues> = {},
): ProductFormValues => ({
  title: "پیراهن نخی",
  category: "12",
  isAvailable: true,
  description: "توضیحات محصول",
  attributeList: [
    {
      key: "size",
      label: "سایز",
      values: [{ label: "ایکس لارج", value: "xl" }],
    },
  ],
  colorList: [{ id: 1, label: "قرمز", value: "red", hex: "#ff0000" }],
  variants: [
    {
      id: 99,
      stock: 5,
      basePrice: 100000,
      discountPercent: 15,
      color: 1,
      attributes: { size: "xl" },
    },
  ],
  ...overrides,
});

const makeDetailResponse = (
  overrides: Partial<ProductDetailResponse> = {},
): ProductDetailResponse => ({
  id: 10,
  title: "پیراهن نخی",
  category: "12",
  categoryLabel: "پوشاک",
  description: "توضیحات محصول",
  images: [],
  isAvailable: true,
  stock: 5,
  attributeList: [
    {
      key: "size",
      label: "سایز",
      values: [{ label: "ایکس لارج", value: "xl" }],
    },
  ],
  colorList: [{ label: "قرمز", value: "red", hex: "#ff0000" }],
  variants: [
    {
      id: 42,
      stock: 5,
      basePrice: 100000,
      discountedPrice: 85000,
      attributes: { size: "xl" },
      color: { label: "قرمز", value: "red", hex: "#ff0000" },
    },
  ],
  ...overrides,
});

describe("productFormToCreatePayload", () => {
  it("strips variant id, converts category to number, defaults description and images, and cleans attributes", () => {
    const payload = productFormToCreatePayload(
      makeFormValues({
        description: undefined,
        variants: [
          {
            id: 99,
            stock: "7",
            basePrice: "100000",
            discountPercent: undefined,
            color: undefined,
            attributes: {
              size: "xl",
              emptyAttr: "",
              staleKey: "oldValue",
            },
          },
        ],
      }),
    );

    expect(payload).toEqual({
      title: "پیراهن نخی",
      description: "",
      category: 12,
      images: [],
      isAvailable: true,
      variants: [
        {
          basePrice: "100000",
          discountedPrice: null,
          stock: 7,
          attributes: { size: "xl" },
          color: 0,
        },
      ],
    });
    expect("id" in payload.variants[0]).toBe(false);
  });

  it("passes provided images option through to payload", () => {
    const payload = productFormToCreatePayload(makeFormValues(), {
      images: ["/uploads/a.webp", "/uploads/b.webp"],
    });

    expect(payload.images).toEqual(["/uploads/a.webp", "/uploads/b.webp"]);
  });
});

describe("discountPercent to discountedPrice mapping", () => {
  it("maps empty and undefined discountPercent to null", () => {
    const payload = productFormToCreatePayload(
      makeFormValues({
        variants: [
          {
            stock: 5,
            basePrice: 100000,
            discountPercent: undefined,
            color: 1,
            attributes: { size: "xl" },
          },
          {
            stock: 5,
            basePrice: 100000,
            discountPercent: "",
            color: 1,
            attributes: { size: "xl" },
          },
        ],
      }),
    );

    expect(payload.variants[0].discountedPrice).toBeNull();
    expect(payload.variants[1].discountedPrice).toBeNull();
  });

  it("computes discountedPrice string for valid 1..100 integer percentages including 100%", () => {
    const payload = productFormToCreatePayload(
      makeFormValues({
        variants: [
          {
            stock: 5,
            basePrice: 100000,
            discountPercent: 15,
            color: 1,
            attributes: { size: "xl" },
          },
          {
            stock: 5,
            basePrice: 100000,
            discountPercent: 100,
            color: 1,
            attributes: { size: "xl" },
          },
        ],
      }),
    );

    expect(payload.variants[0].discountedPrice).toBe("85000");
    expect(payload.variants[1].discountedPrice).toBe("0");
  });

  it("maps invalid percentages (0, -10, 101, 12.5) and ineffective tiny-price discounts to null", () => {
    const payload = productFormToUpdatePayload(
      makeFormValues({
        variants: [
          {
            id: 1,
            stock: 5,
            basePrice: 100000,
            discountPercent: 0,
            color: 1,
            attributes: { size: "xl" },
          },
          {
            id: 2,
            stock: 5,
            basePrice: 100000,
            discountPercent: -10,
            color: 1,
            attributes: { size: "xl" },
          },
          {
            id: 3,
            stock: 5,
            basePrice: 100000,
            discountPercent: 101,
            color: 1,
            attributes: { size: "xl" },
          },
          {
            id: 4,
            stock: 5,
            basePrice: 100000,
            discountPercent: 12.5,
            color: 1,
            attributes: { size: "xl" },
          },
          {
            id: 5,
            stock: 5,
            basePrice: 50,
            discountPercent: 1,
            color: 1,
            attributes: { size: "xl" },
          },
        ],
      }),
    );

    for (const variant of payload.variants) {
      expect(variant.discountedPrice).toBeNull();
    }
  });
});

describe("productFormToUpdatePayload", () => {
  it("preserves id on existing variants and omits id on newly added variants", () => {
    const payload = productFormToUpdatePayload(
      makeFormValues({
        variants: [
          {
            id: 42,
            stock: 5,
            basePrice: 100000,
            discountPercent: 15,
            color: 1,
            attributes: { size: "xl" },
          },
          {
            id: undefined,
            stock: 2,
            basePrice: 200000,
            discountPercent: undefined,
            color: 1,
            attributes: { size: "xl" },
          },
        ],
      }),
    );

    expect(payload.variants[0].id).toBe(42);
    expect(payload.variants[0].discountedPrice).toBe("85000");
    expect("id" in payload.variants[1]).toBe(false);
    expect(payload.variants[1].discountedPrice).toBeNull();
  });
});

describe("productDetailToForm", () => {
  it("maps color value to id from options.colors and leaves unmatched or omitted colors undefined", () => {
    const withColors = productDetailToForm(makeDetailResponse(), {
      colors: [
        { id: 7, value: "red" },
        { id: 8, value: "blue" },
      ],
    });

    expect(withColors.colorList?.[0]?.id).toBe(7);
    expect(withColors.variants[0].color).toBe(7);

    const withoutColors = productDetailToForm(makeDetailResponse());
    expect(withoutColors.colorList?.[0]?.id).toBeUndefined();
    expect(withoutColors.variants[0].color).toBeUndefined();

    const unmatchedColors = productDetailToForm(makeDetailResponse(), {
      colors: [{ id: 8, value: "blue" }],
    });
    expect(unmatchedColors.colorList?.[0]?.id).toBeUndefined();
    expect(unmatchedColors.variants[0].color).toBeUndefined();
  });

  it("maps discountedPrice values to discountPercent and handles null or 0", () => {
    const res = makeDetailResponse({
      variants: [
        {
          id: 1,
          stock: 3,
          basePrice: 100000,
          discountedPrice: null,
          attributes: { size: "xl" },
          color: { label: "قرمز", value: "red", hex: "#ff0000" },
        },
        {
          id: 2,
          stock: 3,
          basePrice: 100000,
          discountedPrice: 0,
          attributes: { size: "xl" },
          color: { label: "قرمز", value: "red", hex: "#ff0000" },
        },
        {
          id: 3,
          stock: 3,
          basePrice: 100000,
          discountedPrice: 85000,
          attributes: { size: "xl" },
          color: { label: "قرمز", value: "red", hex: "#ff0000" },
        },
      ],
    });

    const form = productDetailToForm(res);

    expect(form.variants[0].discountPercent).toBeUndefined();
    expect(form.variants[1].discountPercent).toBe(100);
    expect(form.variants[2].discountPercent).toBe(15);
  });

  it("normalizes non-finite basePrice to 0 and ignores out-of-range discountedPrice", () => {
    const res = makeDetailResponse({
      variants: [
        {
          id: 1,
          stock: 1,
          basePrice: NaN as unknown as number,
          discountedPrice: 50000,
          attributes: { size: "xl" },
          color: { label: "قرمز", value: "red", hex: "#ff0000" },
        },
        {
          id: 2,
          stock: 1,
          basePrice: 100000,
          discountedPrice: 100000,
          attributes: { size: "xl" },
          color: { label: "قرمز", value: "red", hex: "#ff0000" },
        },
        {
          id: 3,
          stock: 1,
          basePrice: 100000,
          discountedPrice: 120000,
          attributes: { size: "xl" },
          color: { label: "قرمز", value: "red", hex: "#ff0000" },
        },
        {
          id: 4,
          stock: 1,
          basePrice: 100000,
          discountedPrice: -10,
          attributes: { size: "xl" },
          color: { label: "قرمز", value: "red", hex: "#ff0000" },
        },
      ],
    });

    const form = productDetailToForm(res);

    expect(form.variants[0].basePrice).toBe(0);
    expect(form.variants[0].discountPercent).toBeUndefined();
    expect(form.variants[1].discountPercent).toBeUndefined();
    expect(form.variants[2].discountPercent).toBeUndefined();
    expect(form.variants[3].discountPercent).toBeUndefined();
  });
});
