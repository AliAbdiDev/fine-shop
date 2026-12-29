"use client";

import { useMemo } from "react";

import { isNull } from "@sindresorhus/is";

import {
  Page,
  PageContent,
  PageDescription,
  PageFooter,
  PageHeader,
  PageHeading,
  PageTitle,
} from "@/core/components/custom/layout/Page";
import { ModalDrawer } from "@/core/components/custom/modal-drawer/ModalDrawer";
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
import { toPersianNum } from "@/core/utils/helpers";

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
  const {
    handleSubmit,
    isSubmitting,
    pendingEdit,
    confirmEditSubmit,
    cancelPendingEdit,
    imageRetryState,
    retryImageSubmit,
    declineImageRetry,
  } = useProductSubmit({
    editMode,
    id,
    initialImages: productData?.images,
  });

  const removedImagesCount =
    pendingEdit?.imageChanges.removeImageIds.length ?? 0;
  const newImagesCount = pendingEdit?.imageChanges.newFiles.length ?? 0;

  useBreadcrumbLabel({ route: "/admin/products/create-update", title });

  return (
    <Page isLoading={editMode && !isNull(id) && getProduct.isPending}>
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
            <ProductFields categoriesSelect={categoriesSelect} />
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

      <ModalDrawer
        open={!isNull(pendingEdit)}
        onOpenChange={(open) => {
          if (!open) cancelPendingEdit();
        }}
        size="md"
        showClose={false}
        title="تایید ویرایش محصول"
        description={
          <>
            آیا از ذخیره تغییرات این محصول مطمئن هستید؟
            {(removedImagesCount > 0 || newImagesCount > 0) && (
              <>
                <br />
                <span className="mt-2 block space-y-1 text-xs">
                  {removedImagesCount > 0 && (
                    <span className="text-destructive block font-medium">
                      هشدار: {toPersianNum(removedImagesCount)} تصویر به صورت
                      دائمی حذف خواهد شد.
                    </span>
                  )}
                  {newImagesCount > 0 && (
                    <span className="block">
                      {toPersianNum(newImagesCount)} تصویر جدید آپلود خواهد شد.
                    </span>
                  )}
                </span>
              </>
            )}
          </>
        }
        confirmText="تایید و ذخیره"
        cancelText="انصراف"
        confirmLoading={isSubmitting}
        onConfirm={confirmEditSubmit}
      />

      <ModalDrawer
        open={!isNull(imageRetryState)}
        onOpenChange={(open) => {
          if (!open) declineImageRetry();
        }}
        size="md"
        showClose={false}
        title="خطا در ثبت تصاویر محصول"
        description="همه اطلاعات محصول به‌جز تصاویر ثبت شدند و ثبت تصاویر با خطا مواجه شد. آیا مایل به تلاش مجدد برای آپلود تصاویر هستید؟"
        confirmText="بله، تلاش مجدد"
        cancelText="خیر، بازگشت به لیست محصولات"
        confirmLoading={isSubmitting}
        onConfirm={retryImageSubmit}
        onCancel={declineImageRetry}
      />
    </Page>
  );
}
