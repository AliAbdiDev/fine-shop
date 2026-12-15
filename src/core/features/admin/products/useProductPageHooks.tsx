import { useCallback } from "react";

import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";

import { isEmptyString, isPositiveNumber, isUndefined } from "@sindresorhus/is";

import { notify } from "@/core/components/custom/notify";
import { ROUTES } from "@/core/constants/misc";
import {
  buildVariantFromDraft,
  hasDraftVariantInput,
} from "@/core/features/admin/products/product-variants-section/variant-utils";
import { useVariantsValidationStore } from "@/core/features/admin/products/product-variants-section/variants-validation-store";
import { useCategoriesInfiniteSelect } from "@/core/services/domains/categories/categories-queries";
import {
  useCreateProduct,
  useEditProduct,
  useProduct,
} from "@/core/services/domains/products/products-queries";
import {
  type ProductAttributes,
  type EntityId,
  type ProductListItem,
} from "@/core/types/entities.types";

import { type ProductTypeSchema } from "../shared/product-schema";

type ProductVariantPayload = {
  id?: EntityId;
  stock: number;
  base_price: string;
  discounted_price: string;
  attributes: Record<string, string>;
  color?: EntityId;
};

export function useProductPageParams() {
  const searchParams = useSearchParams();
  const editMode = searchParams.get("edit") === "true";
  const rawId = searchParams.get("id");
  const id = isPositiveNumber(Number(rawId)) ? Number(rawId) : null;

  return { editMode, id };
}

export function useProductData({
  editMode,
  id,
}: {
  editMode: boolean;
  id: number | null;
}) {
  const categories = useCategoriesInfiniteSelect({ pageSize: 10 });
  const { isFetched: _r, ...categoriesSelect } = categories;

  const getProduct = useProduct({
    id,
    enabled: editMode && id !== null && categories.isFetched,
  });

  return {
    categoriesSelect,
    getProduct,
    productData: getProduct.data?.data,
  };
}

const CREATE_DEFAULT_VALUES: ProductTypeSchema = {
  title: "",
  description: "",
  category: "",
  isAvailable: true,
  variants: [],
};

export function buildDefaultValues(
  productData: ReturnType<typeof useProductData>["productData"],
): ProductTypeSchema {
  if (!productData) return CREATE_DEFAULT_VALUES;

  return {
    title: productData.title,
    category: productData.category,
    description: productData.description,
    isAvailable: productData.isAvailable,

    variants: productData.variants?.length
      ? productData.variants.map((variant) => {
          const basePrice = Number(variant.basePrice ?? 0);
          const discountedPrice = Number(variant.discountedPrice ?? 0);
          return {
            id: variant.id,
            stock: Number(variant.stock ?? 0),
            basePrice: Number.isFinite(basePrice) ? basePrice : 0,
            discountedPrice:
              Number.isFinite(discountedPrice) && discountedPrice > 0
                ? discountedPrice
                : undefined,
            color: variant.color ?? undefined,
            attributes: variant.attributes,
          };
        })
      : [
          {
            stock: productData.stock ?? "",
            basePrice: "",
            discountedPrice: undefined,
            color: undefined,
            attributes: {},
          },
        ],
  };
}

export function buildVariantPayloads(
  submittedVariants: ProductTypeSchema["variants"],
  attributes: ProductAttributes,
): ProductVariantPayload[] {
  const allowedKeys = new Set(attributes.map((att) => att.key));

  return submittedVariants.map((variant) => {
    const discountNum = Number(variant.discountedPrice);

    const cleanAttributes = Object.fromEntries(
      Object.entries(variant.attributes ?? {}).filter(
        ([key, val]) => !isEmptyString(val) && allowedKeys.has(key),
      ),
    );

    return {
      ...(!isUndefined(variant.id) ? { id: variant.id } : {}),
      stock: Number(variant.stock ?? 0),
      base_price: String(Number(variant.basePrice ?? 0)),
      discounted_price: String(
        Number.isFinite(discountNum) && discountNum > 0 ? discountNum : 0,
      ),
      ...(!isUndefined(variant.color) ? { color: variant.color } : {}),
      attributes: cleanAttributes,
    };
  });
}

export function useVariantSubmission() {
  return useCallback(
    (
      values: ProductListItem,
    ): { variantPayloads: ProductVariantPayload[] } | { error: string } => {
      const attributes: ProductAttributes = (values.attributeList ?? []).map(
        (att) => ({
          ...att,
          label: att.label ?? att.key,
        }),
      );
      const colors = values.colorList ?? [];

      const store = useVariantsValidationStore.getState();
      let submittedVariants = values.variants ?? [];

      if (submittedVariants.length === 0) {
        const isDraftValid = store.validateDraft([], attributes, colors);
        if (!isDraftValid) {
          store.markDraftErrorsVisible();
          return {
            error: "لطفاً خطاهای بخش ترکیب‌ها و قیمت‌گذاری را برطرف کنید.",
          };
        }
        submittedVariants = [
          buildVariantFromDraft(store.draftVariant, attributes),
        ];
      } else if (hasDraftVariantInput(store.draftVariant, attributes)) {
        const isDraftValid = store.validateDraft(
          submittedVariants,
          attributes,
          colors,
        );
        if (!isDraftValid) {
          store.markDraftErrorsVisible();
          return {
            error:
              "ترکیب موجود در ردیف ورود ناقص است؛ ابتدا آن را اصلاح و با دکمه افزودن ثبت کنید.",
          };
        }
        return {
          error:
            "ترکیب موجود در ردیف ورود هنوز با دکمه افزودن (+) به لیست اضافه نشده است.",
        };
      }

      const isVariantsValid = store.validate(
        submittedVariants,
        attributes,
        colors,
      );
      if (!isVariantsValid) {
        store.markAllErrorsVisible();
        return {
          error: "لطفاً خطاهای بخش ترکیب‌ها و قیمت‌گذاری را برطرف کنید.",
        };
      }

      return {
        variantPayloads: buildVariantPayloads(submittedVariants, attributes),
      };
    },
    [],
  );
}

export function useProductSubmit({
  editMode,
  id,
}: {
  editMode: boolean;
  id: number | null;
}) {
  const router = useRouter();
  const create = useCreateProduct();
  const edit = useEditProduct({ id });
  const buildVariants = useVariantSubmission();

  const handleSubmit = useCallback(
    (values: ProductTypeSchema) => {
      const result = buildVariants(values);

      if ("error" in result) {
        notify.error(result.error);
        return;
      }

      const payload = {
        title: values.title,
        category: values.category,
        description: values.description,
        isAvailable: values.isAvailable,
        variants: result.variantPayloads,
      } satisfies ProductTypeSchema;

      const productMethod = editMode ? edit : create;

      productMethod.mutate(payload, {
        onSuccess: () => {
          router.replace(ROUTES.PRODUCTS);
        },
      });
    },
    [buildVariants, create, edit, editMode, router],
  );

  return {
    handleSubmit,
    isSubmitting: create.isPending || edit.isPending,
  };
}
