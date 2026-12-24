"use client";

import { useMemo } from "react";

import {
  Page,
  PageContent,
  PageDescription,
  PageFooter,
  PageHeader,
  PageHeading,
  PageTitle,
} from "@/core/components/custom/layout/Page";
import { Form, FormSubmit } from "@/core/components/custom/SmartForm";
import { productSchema } from "@/core/contracts/product";
import { ProductAttributesSection } from "@/core/features/admin/products/product-attributes-section/ProductAttributesSection";
import { ProductColorsSection } from "@/core/features/admin/products/product-colors-section/ProductColorsSection";
import { ProductVariantsSection } from "@/core/features/admin/products/product-variants-section/components/ProductVariantsSection";
import { ProductFields } from "@/core/features/admin/products/ProductFields";
import {
  buildDefaultValues,
  useProductData,
  useProductPageParams,
  useProductSubmit,
} from "@/core/features/admin/products/useProductPageHooks";
import { useBreadcrumbLabel } from "@/core/states/breadcrumb";

export default function ProductPage() {
  const { editMode, id } = useProductPageParams();

  const { categoriesSelect, getProduct, productData, colorsData } =
    useProductData({
      editMode,
      id,
    });

  const title = editMode ? "ویرایش محصول" : "ایجاد محصول";
  const formKey = editMode
    ? `edit-${id ?? "invalid"}-${productData?.id ?? "loading"}`
    : "create";

  const defaultValues = useMemo(
    () => buildDefaultValues(productData, colorsData, categoriesSelect.options),
    [productData, colorsData, categoriesSelect.options],
  );
  const { handleSubmit, isSubmitting } = useProductSubmit({ editMode, id });

  useBreadcrumbLabel({ route: "/admin/products/create-update", title });

  return (
    <Page isLoading={editMode && id !== null && getProduct.isPending}>
      <PageHeader goBack>
        <PageHeading>
          <PageTitle>{title}</PageTitle>
          <PageDescription>
            اطلاعات پایه، ویژگی‌ها و ترکیب‌های محصول را وارد کنید.
          </PageDescription>
        </PageHeading>
      </PageHeader>

      <PageContent>
        <Form
          key={formKey}
          schema={productSchema}
          warnOnUnsavedChanges
          onSubmit={handleSubmit}
          defaultValues={defaultValues}
        >
          <div className="flex flex-col gap-6">
            <ProductFields
              categoriesSelect={categoriesSelect}
              productData={productData}
            />
            <ProductAttributesSection />
            <ProductColorsSection />
            <ProductVariantsSection />
          </div>

          <PageFooter className="pt-6 pb-4">
            <FormSubmit
              loading={isSubmitting}
              className="min-h-11 w-full tablet-sm:min-h-10 tablet-sm:w-auto"
            >
              ذخیره محصول
            </FormSubmit>
          </PageFooter>
        </Form>
      </PageContent>
    </Page>
  );
}
