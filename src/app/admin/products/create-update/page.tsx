"use client";

import { useEffect } from "react";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";

import { type z } from "zod";

import {
  Page,
  PageActions,
  PageContent,
  PageDescription,
  PageFooter,
  PageHeader,
  PageHeading,
  PageTitle,
} from "@/core/components/custom/layout/Page";
import { Form, FormSubmit } from "@/core/components/custom/SmartForm";
import { ProductFields } from "@/core/features/admin/products/ProductFields";
import { useCategoriesInfiniteSelect } from "@/core/services/domains/categories/categories-queries";
import {
  useCreateProduct,
  useEditProduct,
  useProduct,
} from "@/core/services/domains/products/products-queries";
import { useBreadCrumbSelector } from "@/core/states/breadcrumb";
import { useProductAttributeSelector } from "@/core/states/productAttribute";
import { toFormData } from "@/core/utils/helpers";
import { editProductSchema, productSchema } from "@/core/validation-shema";

const ModalAttribute = dynamic(
  () => import("@/core/features/admin/products/ModalAttribute"),
  {
    ssr: false,
  },
);
type ProductFormValues = z.infer<typeof productSchema>;

export default function ProductPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editMode = searchParams.get("edit") === "true";
  const rawId = searchParams.get("id");
  const parsedId =
    rawId !== null && rawId.trim() !== "" ? Number(rawId) : NaN;
  const id = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  const setLabel = useBreadCrumbSelector.useSetLabel();
  const attributes = useProductAttributeSelector.useAtts();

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
  const firstVariant = productData?.variants?.[0];

  const defaultValues: ProductFormValues | undefined = productData
    ? {
        name: productData.title,
        basePrice: firstVariant?.basePrice ?? 0,
        discountedPrice: firstVariant?.discountedPrice ?? undefined,
        stock: firstVariant?.stock ?? productData.stock,
        category: productData.category,
        categoryLabel: productData.categoryLabel,
        description: productData.description,
        images: productData.images,
        isAvailable: productData.isAvailable,
        attributeList: productData.attributeList,
      }
    : undefined;

  async function handleSubmit(values: ProductFormValues) {
    const formData = toFormData(
      { ...values, attributeList: attributes } as ProductFormValues,
      {
        fileKeys: ["images"],
        jsonKeys: ["attributeList"],
      },
    );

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
          <PageDescription>اطلاعات محصول را وارد کنید.</PageDescription>
        </PageHeading>
        <PageActions>
          <ModalAttribute initAttributes={productData?.attributeList} />
        </PageActions>
      </PageHeader>

      <PageContent>
        <Form
          key={editMode ? `edit-${productData?.id ?? "loading"}` : "create"}
          schema={editMode ? editProductSchema : productSchema}
          onSubmit={handleSubmit}
          defaultValues={defaultValues}
        >
          <ProductFields categoriesSelect={categoriesSelect} />

          <PageFooter>
            <FormSubmit loading={create.isPending || edit.isPending}>
              ذخیره محصول
            </FormSubmit>
          </PageFooter>
        </Form>
      </PageContent>
    </Page>
  );
}
