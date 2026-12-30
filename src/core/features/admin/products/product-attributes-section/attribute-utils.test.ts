import { describe, expect, it } from "vitest";

import {
  MAX_PRODUCT_ATTRIBUTES,
  type ProductAttributeResponse,
  productSchema,
} from "@/core/contracts/product";

import {
  removeAttributeFromList,
  removeAttributeValueFromList,
  upsertAttributeItem,
} from "./attribute-utils";

const baseValidProduct = {
  title: "محصول تست",
  category: "1",
  isAvailable: true,
  description: "توضیحات تست",
  variants: [],
};

const makeAttributes = (count: number): ProductAttributeResponse[] =>
  Array.from({ length: count }, (_, idx) => ({
    key: `attr_${idx}`,
    label: `ویژگی ${idx}`,
    values: [{ label: "مقدار 1", value: "v1" }],
  }));

describe("upsertAttributeItem", () => {
  it("adds a new attribute when key does not exist without mutating the input array", () => {
    const initial: ProductAttributeResponse[] = [
      {
        key: "size",
        label: "سایز",
        values: [{ label: "مدیوم", value: "md" }],
      },
    ];

    const next = upsertAttributeItem(initial, "material", "جنس", [
      { label: "نخی", value: "cotton" },
    ]);

    expect(initial).toHaveLength(1);
    expect(next).toEqual([
      {
        key: "size",
        label: "سایز",
        values: [{ label: "مدیوم", value: "md" }],
      },
      {
        key: "material",
        label: "جنس",
        values: [{ label: "نخی", value: "cotton" }],
      },
    ]);
  });

  it("merges values deduplicated by value when re-inserting an existing key", () => {
    const initial: ProductAttributeResponse[] = [
      {
        key: "size",
        label: "سایز",
        values: [
          { label: "مدیوم", value: "md" },
          { label: "لارج", value: "lg" },
        ],
      },
    ];

    const next = upsertAttributeItem(initial, "size", "سایز", [
      { label: "لارج (بروزرسانی)", value: "lg" },
      { label: "ایکس لارج", value: "xl" },
    ]);

    expect(next).toHaveLength(1);
    expect(next[0].values).toEqual([
      { label: "مدیوم", value: "md" },
      { label: "لارج (بروزرسانی)", value: "lg" },
      { label: "ایکس لارج", value: "xl" },
    ]);
  });
});

describe("removeAttributeFromList", () => {
  it("removes the matching attribute by key and keeps remaining items intact", () => {
    const initial: ProductAttributeResponse[] = [
      { key: "size", label: "سایز", values: [{ label: "مدیوم", value: "md" }] },
      {
        key: "material",
        label: "جنس",
        values: [{ label: "نخی", value: "cotton" }],
      },
    ];

    const next = removeAttributeFromList(initial, "size");

    expect(initial).toHaveLength(2);
    expect(next).toEqual([
      {
        key: "material",
        label: "جنس",
        values: [{ label: "نخی", value: "cotton" }],
      },
    ]);

    expect(removeAttributeFromList(initial, "missing")).toEqual(initial);
  });
});

describe("removeAttributeValueFromList", () => {
  it("removes only the targeted value when other values remain", () => {
    const initial: ProductAttributeResponse[] = [
      {
        key: "size",
        label: "سایز",
        values: [
          { label: "مدیوم", value: "md" },
          { label: "لارج", value: "lg" },
        ],
      },
    ];

    const next = removeAttributeValueFromList(initial, "size", "md");

    expect(next).toEqual([
      {
        key: "size",
        label: "سایز",
        values: [{ label: "لارج", value: "lg" }],
      },
    ]);
  });

  it("drops the parent attribute automatically when its last value is removed", () => {
    const initial: ProductAttributeResponse[] = [
      {
        key: "size",
        label: "سایز",
        values: [{ label: "مدیوم", value: "md" }],
      },
      {
        key: "material",
        label: "جنس",
        values: [{ label: "نخی", value: "cotton" }],
      },
    ];

    const next = removeAttributeValueFromList(initial, "size", "md");

    expect(next).toEqual([
      {
        key: "material",
        label: "جنس",
        values: [{ label: "نخی", value: "cotton" }],
      },
    ]);
  });
});

describe("productSchema MAX_PRODUCT_ATTRIBUTES boundary", () => {
  it("sets MAX_PRODUCT_ATTRIBUTES to 20 and accepts 20 dynamic attributes", () => {
    expect(MAX_PRODUCT_ATTRIBUTES).toBe(20);

    const parsed = productSchema.safeParse({
      ...baseValidProduct,
      attributeList: makeAttributes(20),
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects 21 dynamic attributes with the exact max attributes error message", () => {
    const parsed = productSchema.safeParse({
      ...baseValidProduct,
      attributeList: makeAttributes(21),
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ["attributeList"],
            message: "حداکثر 20 ویژگی داینامیک برای هر محصول مجاز است",
          }),
        ]),
      );
    }
  });
});
