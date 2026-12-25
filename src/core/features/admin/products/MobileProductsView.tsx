"use client";

import { type Route } from "next";

import { useRouter } from "next/navigation";

import { isEmptyArray, isNull, isNullOrUndefined } from "@sindresorhus/is";
import {
  PackageMinusIcon,
  PackageOpenIcon,
  PackagePlusIcon,
  PenIcon,
} from "lucide-react";

import { ModalDrawer } from "@/core/components/custom/modal-drawer/ModalDrawer";
import { Badge } from "@/core/components/ui/badge";
import { Button, ButtonLink } from "@/core/components/ui/button";
import { Card, CardContent } from "@/core/components/ui/card";
import { ROUTES } from "@/core/constants/misc";
import { type ProductListItemResponse } from "@/core/contracts/product";
import { useAdminProductsList } from "@/core/features/admin/products/useAdminProductsList";
import { MobileListSkeleton } from "@/core/features/admin/shared/mobile/MobileListSkeleton";
import { MobilePagination } from "@/core/features/admin/shared/mobile/MobilePagination";
import { SearchInput } from "@/core/features/admin/shared/SearchInput";
import { safeCalculateDiscountPercent } from "@/core/utils/calculate";
import { toPersianNum } from "@/core/utils/helpers";

function MobileProductCard({
  product,
  onDeleteRequest,
  isDeleting,
}: {
  product: ProductListItemResponse;
  onDeleteRequest: (product: ProductListItemResponse) => void;
  isDeleting: boolean;
}) {
  const discountedPrice = product.discountedPrice;
  const hasDiscount =
    !isNullOrUndefined(discountedPrice) &&
    discountedPrice >= 0 &&
    !isNullOrUndefined(product.basePrice) &&
    discountedPrice < product.basePrice;

  const discountResult =
    !isNullOrUndefined(discountedPrice) &&
    discountedPrice >= 0 &&
    !isNullOrUndefined(product.basePrice) &&
    discountedPrice < product.basePrice
      ? safeCalculateDiscountPercent(product.basePrice, discountedPrice)
      : null;
  const discountPercent = discountResult?.success ? discountResult.data : 0;

  return (
    <Card className="rounded-2xl shadow-xs">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-vazir-bold text-foreground text-sm leading-relaxed">
            {product.title}
          </h2>
          <Badge
            variant={product.isAvailable ? "secondary" : "outline"}
            className="shrink-0"
          >
            {product.isAvailable ? "موجود" : "ناموجود"}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <Badge variant="outline">{product.category}</Badge>
          <span className="text-muted-foreground">
            موجودی: {toPersianNum(product.stock)} عدد
          </span>
        </div>

        <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2">
          {hasDiscount ? (
            <>
              <div className="flex flex-col gap-0.5">
                <span className="font-vazir-bold text-foreground text-sm">
                  {toPersianNum(product.discountedPrice)} تومان
                </span>
                <span className="text-muted-foreground text-xs line-through">
                  {toPersianNum(product.basePrice)} تومان
                </span>
              </div>
              <Badge variant="secondary">
                ٪{toPersianNum(discountPercent)} تخفیف
              </Badge>
            </>
          ) : !isNullOrUndefined(product.basePrice) ? (
            <span className="font-vazir-bold text-foreground text-sm">
              {toPersianNum(product.basePrice)} تومان
            </span>
          ) : (
            <span className="text-muted-foreground text-xs">قیمت ثبت نشده</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <ButtonLink
            href={
              `${ROUTES.PRODUCTS_CREATE_UPDATE}?id=${product.id}&edit=true` as Route
            }
            variant="outline"
            className="min-h-11 w-full"
          >
            <PenIcon className="size-4" aria-hidden="true" />
            <span>ویرایش</span>
          </ButtonLink>

          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting}
            onClick={() => onDeleteRequest(product)}
            className="min-h-11 w-full"
          >
            <PackageMinusIcon className="size-4" aria-hidden="true" />
            <span>حذف</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Mobile-first card list view for seller product management.
 */
export function MobileProductsView() {
  const router = useRouter();
  const {
    products,
    totalPages,
    rowCount,
    searchInput,
    search,
    setSearchInput,
    page,
    setPagination,
    isPending,
    isRemoving,
    deleteTarget,
    setDeleteTarget,
    confirmDelete,
  } = useAdminProductsList({ defaultPageSize: 3 });

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-vazir-bold text-foreground text-base">
            مدیریت محصولات
          </h1>
          <p className="text-muted-foreground text-xs">
            لیست تمام محصولات ثبت‌شده به همراه قیمت، موجودی و وضعیت.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => router.push(ROUTES.PRODUCTS_CREATE_UPDATE)}
          className="min-h-11 w-full"
        >
          <PackagePlusIcon className="size-4" aria-hidden="true" />
          <span>ایجاد محصول</span>
        </Button>

        <SearchInput
          value={searchInput}
          onChange={setSearchInput}
          placeholder="جستجو با نام محصول..."
        />
      </div>

      {isPending ? (
        <MobileListSkeleton showHeader={false} />
      ) : isEmptyArray(products) ? (
        <Card className="rounded-2xl shadow-xs">
          <CardContent className="flex flex-col items-center gap-3 px-4 py-8 text-center">
            <PackageOpenIcon
              className="text-muted-foreground size-10"
              aria-hidden="true"
            />
            <p className="text-muted-foreground text-sm">
              {search
                ? "محصولی با این عبارت پیدا نشد."
                : "هنوز محصولی ثبت نکرده‌اید."}
            </p>
            {search ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSearchInput("")}
                className="min-h-11 w-full"
              >
                پاک کردن جستجو
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => router.push(ROUTES.PRODUCTS_CREATE_UPDATE)}
                className="min-h-11 w-full"
              >
                <PackagePlusIcon className="size-4" aria-hidden="true" />
                <span>ایجاد اولین محصول</span>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {products.map((product) => (
            <MobileProductCard
              key={product.id}
              product={product}
              isDeleting={isRemoving}
              onDeleteRequest={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <MobilePagination
        page={page}
        pageCount={totalPages}
        rowCount={rowCount}
        onPageChange={(nextPage) => setPagination({ page: nextPage })}
      />

      <ModalDrawer
        open={!isNull(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="حذف محصول"
        description={
          deleteTarget ? (
            <>
              آیا از حذف محصول <strong>{deleteTarget.title}</strong> مطمئن
              هستید؟
              <br />
              این عملیات غیرقابل بازگشت است.
            </>
          ) : undefined
        }
        showClose={!isRemoving}
        confirmText="حذف کن"
        cancelText="انصراف"
        confirmVariant="destructive"
        confirmLoading={isRemoving}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
