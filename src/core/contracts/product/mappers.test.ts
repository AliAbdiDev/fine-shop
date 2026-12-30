import { describe, expect, it } from "vitest";

import {
  buildProductImagesFormData,
  extractProductImageChanges,
  isExistingProductImage,
  productDetailToForm,
  productFormToCreatePayload,
  productFormToUpdatePayload,
} from "./mappers";
import { type ProductFormValues } from "./schema";
import {
  type ProductDetailResponse,
  type ProductImageResponse,
} from "./types";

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

const makeImageResponse = (
  id: number,
  overrides: Partial<ProductImageResponse> = {},
): ProductImageResponse => ({
  id,
  url: `https://example.com/images/${id}.webp`,
  alt: `image-${id}`,
  ...overrides,
});

const makeImageFile = (name: string): File =>
  new File(["image-binary"], name, { type: "image/webp" });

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
          color: null,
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
    expect("images" in payload).toBe(false);
  });

  it("never includes images field even when form values or options contain images", () => {
    const payload = productFormToUpdatePayload(
      makeFormValues({
        images: [makeImageResponse(1), makeImageFile("extra.webp")],
      }),
      {
        images: ["/uploads/a.webp"],
      },
    );

    expect("images" in payload).toBe(false);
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

  it("maps product images into form values", () => {
    const res = makeDetailResponse({
      images: [
        makeImageResponse(11, { url: "https://example.com/11.webp", alt: "front" }),
        makeImageResponse(12, { url: "https://example.com/12.webp", alt: "back" }),
      ],
    });

    const form = productDetailToForm(res);

    expect(form.images).toEqual([
      { id: 11, url: "https://example.com/11.webp", alt: "front" },
      { id: 12, url: "https://example.com/12.webp", alt: "back" },
    ]);

    const emptyForm = productDetailToForm(makeDetailResponse({ images: [] }));
    expect(emptyForm.images).toEqual([]);
  });
});

describe("isExistingProductImage", () => {
  it("returns true only for non-File objects with positive integer id", () => {
    expect(isExistingProductImage(makeImageResponse(1))).toBe(true);
    expect(isExistingProductImage(makeImageFile("a.webp"))).toBe(false);
    expect(isExistingProductImage(null)).toBe(false);
    expect(isExistingProductImage(undefined)).toBe(false);
    expect(isExistingProductImage("https://example.com/a.webp")).toBe(false);
    expect(isExistingProductImage({ url: "https://example.com/a.webp" })).toBe(false);
    expect(isExistingProductImage({ id: 0, url: "https://example.com/a.webp" })).toBe(false);
    expect(isExistingProductImage({ id: -5, url: "https://example.com/a.webp" })).toBe(false);
    expect(isExistingProductImage({ id: 1.5, url: "https://example.com/a.webp" })).toBe(false);
    expect(isExistingProductImage({ id: Number.NaN, url: "https://example.com/a.webp" })).toBe(false);
  });
});

describe("extractProductImageChanges and buildProductImagesFormData", () => {
  it("returns empty changes and null FormData when both arrays are empty", () => {
    const changes = extractProductImageChanges([], []);

    expect(changes).toEqual({
      newFiles: [],
      removeImageIds: [],
    });
    expect(buildProductImagesFormData(changes)).toBeNull();
  });

  it("handles deleting one or more existing images", () => {
    const img1 = makeImageResponse(1);
    const img2 = makeImageResponse(2);
    const img3 = makeImageResponse(3);

    const singleDelete = extractProductImageChanges([img1, img2], [img1]);
    expect(singleDelete).toEqual({
      newFiles: [],
      removeImageIds: [2],
    });
    const singleFd = buildProductImagesFormData(singleDelete);
    expect(singleFd).toBeInstanceOf(FormData);
    expect(singleFd?.getAll("images")).toEqual([]);
    expect(singleFd?.getAll("removeImageIds")).toEqual(["[2]"]);

    const multiDelete = extractProductImageChanges([img1, img2, img3], [img2]);
    expect(multiDelete).toEqual({
      newFiles: [],
      removeImageIds: [1, 3],
    });
    const multiFd = buildProductImagesFormData(multiDelete);
    expect(multiFd).toBeInstanceOf(FormData);
    expect(multiFd?.getAll("images")).toEqual([]);
    expect(multiFd?.getAll("removeImageIds")).toEqual(["[1,3]"]);
  });

  it("handles replacing an existing image slot with a new File", () => {
    const img1 = makeImageResponse(1);
    const img2 = makeImageResponse(2);
    const replacementFile = makeImageFile("replacement.webp");

    const changes = extractProductImageChanges([img1, img2], [replacementFile, img2]);

    expect(changes).toEqual({
      newFiles: [replacementFile],
      removeImageIds: [1],
    });

    const formData = buildProductImagesFormData(changes);
    expect(formData).toBeInstanceOf(FormData);
    expect(formData?.getAll("images")).toEqual([replacementFile]);
    expect(formData?.getAll("removeImageIds")).toEqual(["[1]"]);
  });

  it("handles adding a new File without deleting existing images", () => {
    const img1 = makeImageResponse(1);
    const newFile = makeImageFile("added.webp");

    const changes = extractProductImageChanges([img1], [img1, newFile]);

    expect(changes).toEqual({
      newFiles: [newFile],
      removeImageIds: [],
    });

    const formData = buildProductImagesFormData(changes);
    expect(formData).toBeInstanceOf(FormData);
    expect(formData?.getAll("images")).toEqual([newFile]);
    expect(formData?.getAll("removeImageIds")).toEqual([]);
  });

  it("ignores removing a newly-added unsaved File", () => {
    const img1 = makeImageResponse(1);
    const unsavedFile = makeImageFile("unsaved.webp");

    // Simulate adding an unsaved File locally and then removing it before saving
    const currentAfterAdd = [img1, unsavedFile];
    const currentAfterRemove = currentAfterAdd.filter((item) => item !== unsavedFile);

    const changes = extractProductImageChanges([img1], currentAfterRemove);

    expect(changes).toEqual({
      newFiles: [],
      removeImageIds: [],
    });
    expect(buildProductImagesFormData(changes)).toBeNull();
  });

  it("includes only the latest File when replacing a newly-added unsaved File", () => {
    const img1 = makeImageResponse(1);
    const firstUnsavedFile = makeImageFile("first-unsaved.webp");
    const secondUnsavedFile = makeImageFile("second-unsaved.webp");

    // Simulate replacing the unsaved File slot with another File before saving
    const currentAfterFirstAdd = [img1, firstUnsavedFile];
    const currentAfterReplace = currentAfterFirstAdd.map((item) =>
      item === firstUnsavedFile ? secondUnsavedFile : item,
    );

    const changes = extractProductImageChanges([img1], currentAfterReplace);

    expect(changes).toEqual({
      newFiles: [secondUnsavedFile],
      removeImageIds: [],
    });

    const formData = buildProductImagesFormData(changes);
    expect(formData).toBeInstanceOf(FormData);
    expect(formData?.getAll("images")).toEqual([secondUnsavedFile]);
    expect(formData?.getAll("removeImageIds")).toEqual([]);
  });

  it("handles deleting all existing images when saving with 0 images", () => {
    const img1 = makeImageResponse(10);
    const img2 = makeImageResponse(20);

    const changes = extractProductImageChanges([img1, img2], []);

    expect(changes).toEqual({
      newFiles: [],
      removeImageIds: [10, 20],
    });

    const formData = buildProductImagesFormData(changes);
    expect(formData).toBeInstanceOf(FormData);
    expect(formData?.getAll("images")).toEqual([]);
    expect(formData?.getAll("removeImageIds")).toEqual(["[10,20]"]);
  });

  it("deduplicates duplicate IDs in initialImages", () => {
    const img1 = makeImageResponse(5);
    const img1Duplicate = makeImageResponse(5, { alt: "duplicate" });
    const img2 = makeImageResponse(6);

    const changes = extractProductImageChanges([img1, img1Duplicate, img2], []);

    expect(changes).toEqual({
      newFiles: [],
      removeImageIds: [5, 6],
    });

    const formData = buildProductImagesFormData(changes);
    expect(formData).toBeInstanceOf(FormData);
    expect(formData?.getAll("images")).toEqual([]);
    expect(formData?.getAll("removeImageIds")).toEqual(["[5,6]"]);
  });

  it("safely ignores invalid IDs (0, negative, float, NaN, missing)", () => {
    const invalidInitialImages = [
      { id: 0, url: "https://example.com/0.webp", alt: "zero" },
      { id: -3, url: "https://example.com/neg.webp", alt: "negative" },
      { id: 2.5, url: "https://example.com/float.webp", alt: "float" },
      { id: Number.NaN, url: "https://example.com/nan.webp", alt: "nan" },
      { url: "https://example.com/missing.webp", alt: "missing" },
    ] as unknown as Array<ProductImageResponse>;

    const onlyInvalidChanges = extractProductImageChanges(invalidInitialImages, []);
    expect(onlyInvalidChanges).toEqual({
      newFiles: [],
      removeImageIds: [],
    });
    expect(buildProductImagesFormData(onlyInvalidChanges)).toBeNull();

    const validImg = makeImageResponse(7);
    const invalidCurrentItems: Array<unknown> = [
      { id: 0, url: "https://example.com/0.webp" },
      { id: -1, url: "https://example.com/neg.webp" },
      { id: 3.14, url: "https://example.com/float.webp" },
      { id: Number.NaN, url: "https://example.com/nan.webp" },
      { url: "https://example.com/missing.webp" },
    ];

    const mixedChanges = extractProductImageChanges([validImg], invalidCurrentItems);
    expect(mixedChanges).toEqual({
      newFiles: [],
      removeImageIds: [7],
    });

    const formData = buildProductImagesFormData(mixedChanges);
    expect(formData?.getAll("images")).toEqual([]);
    expect(formData?.getAll("removeImageIds")).toEqual(["[7]"]);
  });

  it("handles undefined passed for initialImages or currentImages", () => {
    expect(extractProductImageChanges(undefined, undefined)).toEqual({
      newFiles: [],
      removeImageIds: [],
    });
    expect(buildProductImagesFormData(extractProductImageChanges(undefined, undefined))).toBeNull();

    const newFile = makeImageFile("only-new.webp");
    const fromUndefinedInitial = extractProductImageChanges(undefined, [newFile]);
    expect(fromUndefinedInitial).toEqual({
      newFiles: [newFile],
      removeImageIds: [],
    });
    const addedFd = buildProductImagesFormData(fromUndefinedInitial);
    expect(addedFd?.getAll("images")).toEqual([newFile]);
    expect(addedFd?.getAll("removeImageIds")).toEqual([]);

    const img1 = makeImageResponse(1);
    const img2 = makeImageResponse(2);
    const fromUndefinedCurrent = extractProductImageChanges([img1, img2], undefined);
    expect(fromUndefinedCurrent).toEqual({
      newFiles: [],
      removeImageIds: [1, 2],
    });
    const removedFd = buildProductImagesFormData(fromUndefinedCurrent);
    expect(removedFd?.getAll("images")).toEqual([]);
    expect(removedFd?.getAll("removeImageIds")).toEqual(["[1,2]"]);
  });
});
