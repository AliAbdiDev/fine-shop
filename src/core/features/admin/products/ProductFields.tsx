"use client";

import { useState } from "react";

import { isNull, isNullOrUndefined, isObject, isString } from "@sindresorhus/is";

import { AlertModal } from "@/core/components/custom/AlertModal";
import { InfiniteSelectField } from "@/core/components/custom/InfiniteSelectField";
import { FormGrid } from "@/core/components/custom/layout/FormGrid";
import {
  FormField,
  FormFieldError,
  FormWatch,
} from "@/core/components/custom/SmartForm";
import { ImageUpload } from "@/core/components/custom/UploadFields";
import { Badge } from "@/core/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { Input } from "@/core/components/ui/input";
import { Switch } from "@/core/components/ui/switch";
import { Textarea } from "@/core/components/ui/textarea";
import {
  type ProductDetailResponse,
  type ProductImageResponse,
} from "@/core/contracts/product";
import { type CategoriesSelectResult } from "@/core/services/domains/categories/categories-types";
import { useRemoveImageProduct } from "@/core/services/domains/products/products-queries";
import {
  type EntityId,
  type ImagesWithFile,
} from "@/core/types/entities.types";
import { isFile, toPersianNum } from "@/core/utils/helpers";

const MAX_IMAGES = 8;

type ProductImageItem = ImagesWithFile[number];

function getImageItemId(item: ProductImageItem | undefined): EntityId | null {
  if (!item || isFile(item)) return null;
  if (isObject(item) && "id" in item && !isNullOrUndefined(item.id))
    return item.id as EntityId;

  return null;
}

function ProductImagesField({
  images,
}: {
  images: ProductImageResponse[] | undefined;
}) {
  const removeImage = useRemoveImageProduct();
  const [deleteTarget, setDeleteTarget] = useState<{
    index: number;
    id: EntityId;
    onRemoveLocal: () => void;
  } | null>(null);

  return (
    <>
      <FormField name="images" label="آپلود تصویر">
        {({ field }) => {
          const currentImages =
            (field.value as unknown as (ProductImageResponse | File)[]) ??
            images ??
            [];

          const reachedMax = currentImages.length >= MAX_IMAGES;
          const slotCount = reachedMax ? MAX_IMAGES : currentImages.length + 1;

          return (
            <>
              <div className="grid grid-cols-2 gap-3 tablet-sm:flex tablet-sm:flex-wrap tablet-sm:gap-4">
                {Array.from({ length: slotCount }).map((_, i) => {
                  const currentItem = currentImages[i];
                  const id = getImageItemId(currentItem);
                  const removeAtIndex = () => {
                    field.onChange(
                      currentImages.filter((_, index) => index !== i),
                    );
                  };

                  return (
                    <div key={`${id ?? ""}-${i}`} className="relative w-fit">
                      <ImageUpload
                        id={i === 0 ? field.id : undefined}
                        value={currentItem ?? null}
                        className="shrink-0"
                        onRemoveRequest={
                          !isNull(id)
                            ? () =>
                                setDeleteTarget({
                                  index: i,
                                  id,
                                  onRemoveLocal: removeAtIndex,
                                })
                            : undefined
                        }
                        onChange={(v) => {
                          if (isFile(v)) {
                            const next = [...currentImages];
                            next[i] = v;
                            field.onChange(next);
                          } else if (isNull(v)) {
                            removeAtIndex();
                          }
                        }}
                      />

                      {i === 0 && Boolean(currentItem) && (
                        <Badge
                          variant="secondary"
                          className="pointer-events-none absolute right-2 bottom-2 shadow-xs"
                        >
                          تصویر اصلی
                        </Badge>
                      )}
                    </div>
                  );
                })}
              </div>

              <span className="text-muted-foreground text-xs">
                {toPersianNum(currentImages.length)} از{" "}
                {toPersianNum(MAX_IMAGES)}
              </span>

              {reachedMax && (
                <FormFieldError>
                  به حداکثر تعداد تصویر ({toPersianNum(MAX_IMAGES)} عدد)
                  رسیده‌اید.
                </FormFieldError>
              )}
            </>
          );
        }}
      </FormField>

      <AlertModal
        open={!isNull(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="حذف تصویر محصول"
        description="آیا از حذف این تصویر ثبت‌شده مطمئن هستید؟"
        confirmText="حذف کن"
        cancelText="انصراف"
        confirmVariant="destructive"
        loading={removeImage.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeImage.mutateAsync(deleteTarget.id);
          deleteTarget.onRemoveLocal();
        }}
      />
    </>
  );
}

export function ProductFields({
  categoriesSelect,
  productData,
}: {
  categoriesSelect: CategoriesSelectResult;
  productData: ProductDetailResponse | undefined;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>اطلاعات پایه و تصاویر</CardTitle>
        <CardDescription>
          نام، دسته‌بندی، وضعیت موجودی، توضیحات و تصاویر محصول را وارد کنید.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <FormGrid>
          <FormField name="title" label="نام محصول">
            {({ field }) => (
              <Input
                {...field}
                placeholder="مثلاً گوشی هوشمند"
                className="min-h-11 tablet-sm:min-h-9"
              />
            )}
          </FormField>

          <FormField name="category" label="دسته‌بندی">
            {({ field }) => {
              return (
                <FormWatch name="categoryLabel">
                  {(categoryLabel) => (
                    <InfiniteSelectField
                      {...categoriesSelect}
                      id={field.id}
                      value={field.value}
                      selectedLabel={
                        isString(categoryLabel) ? categoryLabel : undefined
                      }
                      aria-invalid={field["aria-invalid"]}
                      aria-describedby={field["aria-describedby"]}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                    />
                  )}
                </FormWatch>
              );
            }}
          </FormField>

          <FormField
            name="isAvailable"
            label="محصول موجود است"
            description="با تغییر این وضعیت، موجود بودن محصول در فروشگاه مشخص می‌شود."
            orientation="horizontal"
            className="border-border bg-muted/30 items-center rounded-2xl border p-3.5"
          >
            {({ field }) => (
              <Switch
                id={field.id}
                checked={Boolean(field.value)}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                aria-invalid={field["aria-invalid"]}
                aria-describedby={field["aria-describedby"]}
              />
            )}
          </FormField>

          <FormField
            name="description"
            label="توضیحات"
            className="mobile-lg:col-span-2 laptop:col-span-3"
          >
            {({ field }) => (
              <Textarea
                {...field}
                className="min-h-30"
                value={field.value ?? ""}
                rows={12}
                placeholder="توضیحات محصول..."
              />
            )}
          </FormField>
        </FormGrid>

        <ProductImagesField images={productData?.images} />
      </CardContent>
    </Card>
  );
}
