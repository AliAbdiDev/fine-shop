"use client";

import { useState } from "react";

import { type Route } from "next";

import { useRouter } from "next/navigation";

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
import { MobileListSkeleton } from "@/core/features/admin/mobile/MobileListSkeleton";
import { MobilePagination } from "@/core/features/admin/mobile/MobilePagination";
import { SearchInput } from "@/core/features/admin/shared/SearchInput";
import { useDebounce } from "@/core/hooks/useDebounce";
import { usePaginationQuery } from "@/core/hooks/usePaginationQuery";
import {
  useProducts,
  useRemoveProduct,
} from "@/core/services/domains/products/products-queries";
import { type ProductListItem } from "@/core/types/entities.types";
import { safeCalculateDiscountPercent } from "@/core/utils/calculate";
import { toPersianNum } from "@/core/utils/helpers";

function MobileProductCard({
  product,
  onDeleteRequest,
  isDeleting,
}: {
  product: ProductListItem;
  onDeleteRequest: (product: ProductListItem) => void;
  isDeleting: boolean;
}) {
  const hasDiscount =
    product.discountedPrice != null &&
    product.basePrice != null &&
    product.discountedPrice < product.basePrice;

  const discountResult = hasDiscount
    ? safeCalculateDiscountPercent(product.basePrice, product.discountedPrice)
    : null;
  const discountPercent = discountResult?.success ? discountResult.data : 0;

  return (
    <Card className="rounded-2xl shadow-xs">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-vazir-bold text-foreground text-sm leading-relaxed">
            {product.name}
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
          ) : product.basePrice != null ? (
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
  const remove = useRemoveProduct();

  const [searchInput, setSearchInput] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ProductListItem | null>(
    null,
  );
  const search = useDebounce(searchInput.trim(), 300);

  const { page, size, setPagination } = usePaginationQuery({
    defaultSize: 3,
    resetDeps: [search],
  });

  const { data, isPending } = useProducts({
    page,
    pageSize: size,
    search: search || undefined,
  });

  const products = data?.data ?? [];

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
      ) : products.length === 0 ? (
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
              isDeleting={remove.isPending}
              onDeleteRequest={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <MobilePagination
        page={page}
        pageCount={data?.meta?.totalPages}
        rowCount={data?.meta?.rowCount}
        onPageChange={(nextPage) => setPagination({ page: nextPage })}
      />

      <ModalDrawer
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="حذف محصول"
        description={
          deleteTarget ? (
            <>
              آیا از حذف محصول <strong>{deleteTarget.name}</strong> مطمئن هستید؟
              <br />
              این عملیات غیرقابل بازگشت است.
            </>
          ) : undefined
        }
        showClose={!remove.isPending}
        confirmText="حذف کن"
        cancelText="انصراف"
        confirmVariant="destructive"
        confirmLoading={remove.isPending}
        onConfirm={async () => {
          if (!deleteTarget?.id) return;
          await remove.mutateAsync(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
