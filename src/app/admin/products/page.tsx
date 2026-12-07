"use client";

import { useMemo } from "react";

import { useRouter } from "next/navigation";

import { PackagePlusIcon } from "lucide-react";

import {
  Page,
  PageActions,
  PageContent,
  PageDescription,
  PageHeader,
  PageHeading,
  PageTitle,
} from "@/core/components/custom/layout/Page";
import { ResponsiveSwitch } from "@/core/components/custom/layout/ResponsiveSwitch";
import { DataTable } from "@/core/components/custom/table/DataTable";
import { Button } from "@/core/components/ui/button";
import { ROUTES } from "@/core/constants/misc";
import { getProductCols } from "@/core/features/admin/components/products/column";
import { MobileProductsView } from "@/core/features/admin/components/products/MobileProductsView";
import { PanelLoadingSkeleton } from "@/core/features/admin/components/shared/PanelLoadingSkeleton";
import { SearchInput } from "@/core/features/admin/components/shared/SearchInput";
import { useAdminProductsList } from "@/core/features/admin/hooks/useAdminProductsList";

function DesktopProductsView() {
  const router = useRouter();
  const {
    products,
    meta,
    searchInput,
    setSearchInput,
    page,
    size,
    setPagination,
    isLoading,
    remove,
  } = useAdminProductsList();

  const columns = useMemo(() => getProductCols(remove), [remove]);

  return (
    <Page>
      <PageHeader>
        <PageHeading>
          <PageTitle>مدیریت محصولات</PageTitle>
          <PageDescription>
            لیست تمام محصولات ثبت‌شده به همراه قیمت، موجودی و وضعیت.
          </PageDescription>
        </PageHeading>
        <PageActions>
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="جستجو با نام محصول..."
            className="w-64"
          />
          <Button
            onClick={() => {
              router.push(ROUTES.PRODUCTS_CREATE_UPDATE);
            }}
          >
            <PackagePlusIcon /> ایجاد محصول
          </Button>
        </PageActions>
      </PageHeader>

      <PageContent>
        <DataTable
          columns={columns}
          data={products}
          pageCount={meta?.totalPages}
          rowCount={meta?.rowCount}
          isLoading={isLoading}
          pagination={{ page, size }}
          onPaginationChange={setPagination}
        />
      </PageContent>
    </Page>
  );
}

export default function ProductsPage() {
  return (
    <ResponsiveSwitch
      mobile={<MobileProductsView />}
      desktop={<DesktopProductsView />}
      fallback={<PanelLoadingSkeleton />}
    />
  );
}
