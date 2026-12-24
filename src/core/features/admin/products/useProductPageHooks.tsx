import { useCallback } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import {
  isEmptyArray,
  isNonEmptyArray,
  isNull,
  isPositiveNumber,
  isUndefined,
} from "@sindresorhus/is";

import { notify } from "@/core/components/custom/notify";
import { ROUTES } from "@/core/constants/misc";
import {
  type ProductAttributeResponse,
  productDetailToForm,
  productFormToCreatePayload,
  productFormToUpdatePayload,
  type ProductFormValues,
} from "@/core/contracts/product";
import {
  buildVariantFromDraft,
  hasDraftVariantInput,
} from "@/core/features/admin/products/product-variants-section/variant-utils";
import { useVariantsValidationStore } from "@/core/features/admin/products/product-variants-section/variants-validation-store";
import { useCategoriesInfiniteSelect } from "@/core/services/domains/categories/categories-queries";
import {
  useColors,
  useCreateProduct,
  useEditProduct,
  useProductDetail,
  useUploadProductImage,
} from "@/core/services/domains/products/products-queries";
import { type EntityId } from "@/core/types/entities.types";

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
  const colors = useColors({ enabled: editMode });

  const getProduct = useProductDetail({
    id,
    enabled:
      editMode && !isNull(id) && categories.isFetched && colors.isFetched,
  });

  return {
    categoriesSelect,
    getProduct,
    productData: getProduct.data?.data,
    colorsData: colors.data?.data,
  };
}

const CREATE_DEFAULT_VALUES: Partial<ProductFormValues> = {
  isAvailable: true,
  attributeList: [],
  colorList: [],
  variants: [],
};

export function buildDefaultValues(
  productData: ReturnType<typeof useProductData>["productData"],
  colorsData?: ReturnType<typeof useProductData>["colorsData"],
  categoriesOptions?: ReturnType<
    typeof useProductData
  >["categoriesSelect"]["options"],
): Partial<ProductFormValues> {
  if (!productData) return CREATE_DEFAULT_VALUES;
  return productDetailToForm(productData, {
    colors: colorsData,
    categories: categoriesOptions,
  });
}

/* ---------------------------------- */
/*          Variant submission        */
/* ---------------------------------- */
const SUBMISSION_ERRORS = {
  fixErrors: "لطفاً خطاهای بخش ترکیب‌ها و قیمت‌گذاری را برطرف کنید.",
  incompleteDraft:
    "ترکیب موجود در ردیف ورود ناقص است؛ ابتدا آن را اصلاح و با دکمه افزودن ثبت کنید.",
  unaddedDraft:
    "ترکیب موجود در ردیف ورود هنوز با دکمه افزودن (+) به لیست اضافه نشده است.",
} as const;

export type VariantSubmissionResult =
  { variants: NonNullable<ProductFormValues["variants"]> } | { error: string };

function normalizeAttributes(
  attributes?: ProductAttributeResponse[],
): ProductAttributeResponse[] {
  return (attributes ?? []).map((att) => ({
    ...att,
    label: att.label ?? att.key,
  }));
}

/**
 * منطق اعتبارسنجی و نرمال‌سازی ترکیب‌ها هنگام submit.
 * عمداً stateless و بدون hook است تا در هر جایی قابل استفاده باشد.
 */
export function resolveVariantSubmission(
  values: ProductFormValues,
): VariantSubmissionResult {
  const attributes = normalizeAttributes(values.attributeList);
  const colors = values.colorList ?? [];
  const submitted = values.variants ?? [];
  const store = useVariantsValidationStore.getState();

  // ۱) هنوز ترکیبی ثبت نشده → ردیف درفت را به‌عنوان اولین ترکیب commit کن.
  if (isEmptyArray(submitted)) {
    if (!store.validateDraft([], attributes, colors)) {
      store.markDraftErrorsVisible();
      return { error: SUBMISSION_ERRORS.fixErrors };
    }
    return {
      variants: [buildVariantFromDraft(store.draftVariant, attributes)],
    };
  }

  if (hasDraftVariantInput(store.draftVariant, attributes)) {
    if (!store.validateDraft(submitted, attributes, colors)) {
      store.markDraftErrorsVisible();
      return { error: SUBMISSION_ERRORS.incompleteDraft };
    }
    return { error: SUBMISSION_ERRORS.unaddedDraft };
  }

  if (!store.validate(submitted, attributes, colors)) {
    store.markAllErrorsVisible();
    return { error: SUBMISSION_ERRORS.fixErrors };
  }

  return { variants: submitted };
}

/* ---------------------------------- */
/*            Product submit          */
/* ---------------------------------- */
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
  const uploadImages = useUploadProductImage();

  const uploadImagesIfNeeded = useCallback(
    async (targetId: EntityId, images: File[]) => {
      if (isEmptyArray(images)) return;

      const formData = new FormData();
      for (const file of images) {
        formData.append("images", file);
      }

      await uploadImages.mutateAsync({
        id: targetId,
        payload: formData,
      });
    },
    [uploadImages],
  );

  const handleSubmit = useCallback(
    async (values: ProductFormValues) => {
      const result = resolveVariantSubmission(values);

      if ("error" in result) {
        notify.error(result.error);
        return;
      }

      const normalizedValues: ProductFormValues = {
        ...values,
        variants: result.variants,
      };

      const images = normalizedValues.images ?? [];

      try {
        if (editMode) {
          if (isNull(id)) {
            notify.error("شناسه محصول برای ویرایش معتبر نیست.");
            return;
          }

          const updatePayload = productFormToUpdatePayload(normalizedValues);
          await edit.mutateAsync({ ...updatePayload, images: [] });

          if (isNonEmptyArray(images)) await uploadImagesIfNeeded(id, images);

          // router.replace(ROUTES.PRODUCTS);
          return;
        }

        const createPayload = productFormToCreatePayload(normalizedValues);
        const createdResponse = await create.mutateAsync({
          ...createPayload,
          images: [],
        });
        const createdId = createdResponse.data?.id;

        if (!isUndefined(createdId) && isNonEmptyArray(images)) {
          try {
            await uploadImagesIfNeeded(createdId, images);
          } catch {
            notify.error(
              "محصول ایجاد شد اما آپلود تصاویر ناموفق بود. از بخش ویرایش دوباره تلاش کنید.",
            );
            router.replace(`${ROUTES.PRODUCTS}?edit=true&id=${createdId}`);
            return;
          }
        }

        // router.replace(ROUTES.PRODUCTS);
      } catch {
        /* empty */
      }
    },
    [create, edit, editMode, id, router, uploadImagesIfNeeded],
  );

  return {
    handleSubmit,
    isSubmitting: create.isPending || edit.isPending || uploadImages.isPending,
  };
}
