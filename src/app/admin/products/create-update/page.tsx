"use client";

import { useEffect } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import { type z } from "zod";

import {
  Page,
  PageContent,
  PageDescription,
  PageFooter,
  PageHeader,
  PageHeading,
  PageTitle,
} from "@/core/components/custom/layout/Page";
import { notify } from "@/core/components/custom/notify";
import { Form, FormSubmit } from "@/core/components/custom/SmartForm";
import { ProductAttributesSection } from "@/core/features/admin/products/product-attributes-section/ProductAttributesSection";
import { ProductVariantsSection } from "@/core/features/admin/products/product-variants-section/ProductVariantsSection";
import {
  buildVariantFromDraft,
  hasDraftVariantInput,
} from "@/core/features/admin/products/product-variants-section/variant-utils";
import { useVariantsValidationStore } from "@/core/features/admin/products/product-variants-section/variants-validation-store";
import { ProductFields } from "@/core/features/admin/products/ProductFields";
import { useCategoriesInfiniteSelect } from "@/core/services/domains/categories/categories-queries";
import {
  useCreateProduct,
  useEditProduct,
  useProduct,
} from "@/core/services/domains/products/products-queries";
import { useBreadCrumbSelector } from "@/core/states/breadcrumb";
import {
  type ProductAttributes,
  type ProductVariantPayload,
} from "@/core/types/entities.types";
import { toFormData } from "@/core/utils/helpers";
import {
  editProductSchema,
  productSchema,
} from "@/core/validation-schema/product";

type ProductFormValues = z.infer<typeof productSchema>;

function parseJsonIfString<T>(value: unknown, fallback: T): T {
  if (typeof value === "string") {
    try {
      return (JSON.parse(value) as T) ?? fallback;
    } catch {
      return fallback;
    }
  }
  return (value as T) ?? fallback;
}

const CREATE_DEFAULT_VALUES: Partial<ProductFormValues> = {
  isAvailable: true,
  attributeList: [],
  variants: [],
};

export default function ProductPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editMode = searchParams.get("edit") === "true";
  const rawId = searchParams.get("id");
  const parsedId = rawId !== null && rawId.trim() !== "" ? Number(rawId) : NaN;
  const id = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  const setLabel = useBreadCrumbSelector.useSetLabel();

  const create = useCreateProduct();
  const edit = useEditProduct({ id });

  const categories = useCategoriesInfiniteSelect({
    pageSize: 10,
  });

  const { isFetched: _r, ...categoriesSelect } = categories;
  const getProduct = useProduct({
    id,
    enabled: editMode && id !== null && categories.isFetched,
  });

  const title = editMode ? "ویرایش محصول" : "ایجاد محصول";
  const productData = getProduct.data?.data;

  const defaultValues: Partial<ProductFormValues> = productData
    ? {
        name: productData.title,
        category: productData.category,
        categoryLabel: productData.categoryLabel,
        description: productData.description,
        images: productData.images,
        isAvailable: productData.isAvailable,
        attributeList: parseJsonIfString<ProductAttributes>(
          productData.attributeList,
          [],
        ),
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
                attributes: parseJsonIfString<Record<string, string>>(
                  variant.attributes,
                  {},
                ),
              };
            })
          : [
              {
                stock: productData.stock ?? "",
                basePrice: "",
                discountedPrice: undefined,
                attributes: {},
              },
            ],
      }
    : CREATE_DEFAULT_VALUES;

  async function handleSubmit(values: ProductFormValues) {
    const attributes = values.attributeList ?? [];
    const store = useVariantsValidationStore.getState();
    let submittedVariants = values.variants ?? [];

    if (submittedVariants.length === 0) {
      const isDraftValid = store.validateDraft([], attributes);
      if (!isDraftValid) {
        store.markDraftErrorsVisible();
        notify.error("لطفاً خطاهای بخش ترکیب‌ها و قیمت‌گذاری را برطرف کنید.");
        return;
      }

      submittedVariants = [
        buildVariantFromDraft(store.draftVariant, attributes),
      ];
    } else if (hasDraftVariantInput(store.draftVariant, attributes)) {
      const isDraftValid = store.validateDraft(submittedVariants, attributes);
      if (!isDraftValid) {
        store.markDraftErrorsVisible();
        notify.error(
          "ترکیب موجود در ردیف ورود ناقص است؛ ابتدا آن را اصلاح و با دکمه افزودن ثبت کنید.",
        );
        return;
      }

      notify.error(
        "ترکیب موجود در ردیف ورود هنوز با دکمه افزودن (+) به لیست اضافه نشده است.",
      );
      return;
    }

    const isVariantsValid = store.validate(submittedVariants, attributes);

    if (!isVariantsValid) {
      store.markAllErrorsVisible();
      notify.error("لطفاً خطاهای بخش ترکیب‌ها و قیمت‌گذاری را برطرف کنید.");
      return;
    }

    const allowedKeys = new Set(attributes.map((att) => att.key));
    const variantPayloads: ProductVariantPayload[] = submittedVariants.map(
      (variant) => {
        const discountNum = Number(variant.discountedPrice);
        const cleanAttributes =
          attributes.length > 0
            ? Object.fromEntries(
                Object.entries(variant.attributes ?? {}).filter(
                  ([key, val]) => val !== "" && allowedKeys.has(key),
                ),
              )
            : {};

        return {
          ...(variant.id !== undefined ? { id: variant.id } : {}),
          stock: Number(variant.stock ?? 0),
          base_price: String(Number(variant.basePrice ?? 0)),
          discounted_price: String(
            Number.isFinite(discountNum) && discountNum > 0 ? discountNum : 0,
          ),
          attributes: cleanAttributes,
        };
      },
    );

    const payload = {
      name: values.name,
      category: values.category,
      categoryLabel: values.categoryLabel,
      description: values.description,
      images: values.images,
      isAvailable: values.isAvailable,
      attributeList: attributes,
      variants: variantPayloads,
    };

    const formData = toFormData(payload, {
      fileKeys: ["images"],
      jsonKeys: ["attributeList", "variants"],
    });

    (editMode ? edit : create).mutate(formData, {
      onSuccess: () => {
        router.replace("/admin/products");
      },
    });
  }

  useEffect(
    () => setLabel("/admin/products/create-update", title),
    [setLabel, title],
  );

  return (
    <Page isLoading={editMode && id !== null && getProduct.isPending}>
      <PageHeader forwardBack>
        <PageHeading>
          <PageTitle>{title}</PageTitle>
          <PageDescription>
            اطلاعات پایه، ویژگی‌ها و ترکیب‌های محصول را وارد کنید.
          </PageDescription>
        </PageHeading>
      </PageHeader>

      <PageContent>
        <Form
          key={editMode ? `edit-${productData?.id ?? "loading"}` : "create"}
          schema={editMode ? editProductSchema : productSchema}
          warnOnUnsavedChanges
          onSubmit={handleSubmit}
          defaultValues={defaultValues}
        >
          <div className="flex flex-col gap-6">
            <ProductFields categoriesSelect={categoriesSelect} />
            <ProductAttributesSection />
            <ProductVariantsSection />
          </div>

          <PageFooter className="pt-6 pb-4">
            <FormSubmit
              loading={create.isPending || edit.isPending}
              className="min-h-11 w-full sm:min-h-10 sm:w-auto"
            >
              ذخیره محصول
            </FormSubmit>
          </PageFooter>
        </Form>
      </PageContent>
    </Page>
  );
}
