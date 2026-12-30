"use client";

import { useState } from "react";

import {
  isNull,
  isNullOrUndefined,
  isPlainObject,
  isString,
  isUndefined,
} from "@sindresorhus/is";

import { InfiniteSelectField } from "@/core/components/custom/InfiniteSelectField";
import { FormGrid } from "@/core/components/custom/layout/FormGrid";
import {
  OptimizedImageUpload,
  type OptimizationTone,
  type OptimizationUxFeedback,
} from "@/core/components/custom/OptimizedImageUpload";
import {
  FormField,
  FormFieldError,
  FormWatch,
} from "@/core/components/custom/SmartForm";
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
  isExistingProductImage,
  type ProductImageResponse,
} from "@/core/contracts/product";
import { type CategoriesSelectResult } from "@/core/services/domains/categories/categories-types";
import { isFile, toPersianNum } from "@/core/utils/helpers";

const MAX_IMAGES = 8;
const MAX_PRODUCT_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const OPTIMIZATION_TONE_CLASS: Record<OptimizationTone, string> = {
  neutral: "text-muted-foreground",
  info: "text-muted-foreground",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
};

const fileSlotTokens = new WeakMap<File, number>();
const pinnedSlotKeys = new WeakMap<File, string>();
let nextFileSlotToken = 0;

function getFileSlotToken(file: File): number {
  const existing = fileSlotTokens.get(file);
  if (!isUndefined(existing)) return existing;

  const token = nextFileSlotToken++;
  fileSlotTokens.set(file, token);
  return token;
}

function bindFileToSlotKey(file: File, slotKey: string): void {
  pinnedSlotKeys.set(file, slotKey);
}

function getImageSlotKey(
  item: unknown,
  seenKeys: Map<string, number>,
  emptySlotKey: string,
): string {
  if (isNullOrUndefined(item)) return emptySlotKey;

  const baseKey = isFile(item)
    ? (pinnedSlotKeys.get(item) ??
      `file-${item.name}-${item.size}-${item.lastModified}-${getFileSlotToken(item)}`)
    : isExistingProductImage(item)
      ? `img-${item.id}`
      : isPlainObject(item) && "url" in item && isString(item.url)
        ? `url-${item.url}`
        : "unknown-slot";

  const occurrence = seenKeys.get(baseKey) ?? 0;
  seenKeys.set(baseKey, occurrence + 1);

  return occurrence === 0 ? baseKey : `${baseKey}-${occurrence}`;
}

function ProductImagesField({
  onOptimizingChange,
}: {
  onOptimizingChange?: (slotKey: string, isOptimizing: boolean) => void;
}) {
  const [lastFeedback, setLastFeedback] =
    useState<OptimizationUxFeedback | null>(null);
  const [emptySlotNonce, setEmptySlotNonce] = useState(0);

  return (
    <FormField name="images" label="آپلود تصویر">
      {({ field }) => {
        const currentImages =
          (field.value as unknown as Array<ProductImageResponse | File>) ?? [];

        const reachedMax = currentImages.length >= MAX_IMAGES;
        const slotCount = reachedMax ? MAX_IMAGES : currentImages.length + 1;
        const seenSlotKeys = new Map<string, number>();
        const emptySlotKey = `empty-slot-${emptySlotNonce}`;

        return (
          <>
            <div className="grid grid-cols-2 gap-3 tablet-sm:flex tablet-sm:flex-wrap tablet-sm:gap-4">
              {Array.from({ length: slotCount }).map((_, i) => {
                const currentItem = currentImages[i];
                const slotKey = getImageSlotKey(
                  currentItem,
                  seenSlotKeys,
                  emptySlotKey,
                );
                const removeAtIndex = () => {
                  field.onChange(
                    currentImages.filter((_, index) => index !== i),
                  );
                };

                return (
                  <div key={slotKey} className="relative w-fit">
                    <OptimizedImageUpload
                      id={i === 0 ? field.id : undefined}
                      value={currentItem ?? null}
                      preset="product"
                      maxSize={MAX_PRODUCT_IMAGE_SIZE_BYTES}
                      onOptimizationFeedback={setLastFeedback}
                      onRemoveFeedback={() => setLastFeedback(null)}
                      onOptimizingChange={
                        onOptimizingChange
                          ? (optimizing) =>
                              onOptimizingChange(slotKey, optimizing)
                          : undefined
                      }
                      onChange={(v) => {
                        if (isFile(v)) {
                          // Preserve the slot's React key so completing optimization never remounts it.
                          bindFileToSlotKey(v, slotKey);
                          if (isNullOrUndefined(currentItem)) {
                            setEmptySlotNonce((n) => n + 1);
                          }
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

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="text-muted-foreground">
                {toPersianNum(currentImages.length)} از{" "}
                {toPersianNum(MAX_IMAGES)}
              </span>

              {lastFeedback && (
                <span className={OPTIMIZATION_TONE_CLASS[lastFeedback.tone]}>
                  {lastFeedback.message}
                </span>
              )}
            </div>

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
  );
}

export function ProductFields({
  categoriesSelect,
  onOptimizingChange,
}: {
  categoriesSelect: CategoriesSelectResult;
  onOptimizingChange?: (slotKey: string, isOptimizing: boolean) => void;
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

        <ProductImagesField onOptimizingChange={onOptimizingChange} />
      </CardContent>
    </Card>
  );
}
