import { useCallback, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import {
  isEmptyArray,
  isNull,
  isPositiveNumber,
  isUndefined,
} from "@sindresorhus/is";

import { notify } from "@/core/components/custom/notify";
import { ROUTES } from "@/core/constants/misc";
import {
  buildProductImagesFormData,
  extractProductImageChanges,
  type ProductAttributeResponse,
  productDetailToForm,
  productFormToCreatePayload,
  productFormToUpdatePayload,
  type ProductFormValues,
  type ProductImageChanges,
  type ProductImageResponse,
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
import { isFile } from "@/core/utils/helpers";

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
 * Stateless variant validation and normalization logic executed on form submit.
 */
export function resolveVariantSubmission(
  values: ProductFormValues,
): VariantSubmissionResult {
  const attributes = normalizeAttributes(values.attributeList);
  const colors = values.colorList ?? [];
  const submitted = values.variants ?? [];
  const store = useVariantsValidationStore.getState();

  // 1) No submitted variants yet: validate and commit the draft row as the first variant.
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
type PendingEditState = {
  values: ProductFormValues;
  imageChanges: ProductImageChanges;
};

type ImageRetryState = {
  id: EntityId;
  changes: ProductImageChanges;
};

export function useProductSubmit({
  editMode,
  id,
  initialImages,
}: {
  editMode: boolean;
  id: number | null;
  initialImages?: ReadonlyArray<ProductImageResponse>;
}) {
  const router = useRouter();
  const create = useCreateProduct();
  const edit = useEditProduct({ id });
  const uploadImages = useUploadProductImage();

  const [pendingEdit, setPendingEdit] = useState<PendingEditState | null>(null);
  const [imageRetryState, setImageRetryState] =
    useState<ImageRetryState | null>(null);

  const uploadImagesIfNeeded = useCallback(
    async (targetId: EntityId, changes: ProductImageChanges) => {
      const formData = buildProductImagesFormData(changes);
      if (isNull(formData)) return;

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

      if (editMode) {
        if (isNull(id)) {
          notify.error("شناسه محصول برای ویرایش معتبر نیست.");
          return;
        }

        const imageChanges = extractProductImageChanges(initialImages, images);
        setPendingEdit({ values: normalizedValues, imageChanges });
        return;
      }

      try {
        const createPayload = productFormToCreatePayload(normalizedValues);
        const createdResponse = await create.mutateAsync({
          ...createPayload,
          images: [],
        });
        const createdId = createdResponse.data?.id;
        const createImageChanges: ProductImageChanges = {
          newFiles: images.filter(isFile),
          removeImageIds: [],
        };

        if (
          !isUndefined(createdId) &&
          !isNull(buildProductImagesFormData(createImageChanges))
        ) {
          try {
            await uploadImagesIfNeeded(createdId, createImageChanges);
          } catch {
            notify.error(
              "محصول ایجاد شد اما آپلود تصاویر ناموفق بود. از بخش ویرایش دوباره تلاش کنید.",
            );
            router.replace(`${ROUTES.PRODUCTS}?edit=true&id=${createdId}`);
            return;
          }
        }
      } catch {
        /* empty */
      }
    },
    [create, editMode, id, initialImages, router, uploadImagesIfNeeded],
  );

  const confirmEditSubmit = useCallback(async () => {
    if (isNull(pendingEdit) || isNull(id)) return;

    const { values: normalizedValues, imageChanges } = pendingEdit;

    try {
      await edit.mutateAsync(productFormToUpdatePayload(normalizedValues));
    } catch {
      // Close the edit confirmation modal so the user can fix form errors.
      setPendingEdit(null);
      return;
    }

    const formData = buildProductImagesFormData(imageChanges);
    if (!isNull(formData)) {
      try {
        await uploadImages.mutateAsync({
          id,
          payload: formData,
        });
      } catch {
        // Close confirmation modal and open image retry modal with preserved changes.
        setPendingEdit(null);
        setImageRetryState({ id, changes: imageChanges });
        return;
      }
    }

    setPendingEdit(null);
  }, [edit, id, pendingEdit, uploadImages]);

  const cancelPendingEdit = useCallback(() => {
    setPendingEdit(null);
  }, []);

  const retryImageSubmit = useCallback(async () => {
    if (isNull(imageRetryState)) return;

    const formData = buildProductImagesFormData(imageRetryState.changes);
    if (isNull(formData)) {
      setImageRetryState(null);
      return;
    }

    await uploadImages.mutateAsync({
      id: imageRetryState.id,
      payload: formData,
    });

    setImageRetryState(null);
    notify.success("تغییرات تصاویر با موفقیت ثبت شد.");
  }, [imageRetryState, uploadImages]);

  const declineImageRetry = useCallback(() => {
    setImageRetryState(null);
    router.replace(ROUTES.PRODUCTS);
  }, [router]);

  return {
    handleSubmit,
    isSubmitting: create.isPending || edit.isPending || uploadImages.isPending,
    pendingEdit,
    confirmEditSubmit,
    cancelPendingEdit,
    imageRetryState,
    retryImageSubmit,
    declineImageRetry,
  };
}
