"use client";

import { useMemo, useState } from "react";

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
import { DataTable } from "@/core/components/custom/table/DataTable";
import { Button } from "@/core/components/ui/button";
import { BREAKPOINTS } from "@/core/constants/misc";
import { getProductCols } from "@/core/features/admin/products/column";
import { MobileProductsView } from "@/core/features/admin/products/MobileProductsView";
import { PanelLoadingSkeleton } from "@/core/features/admin/shared/PanelLoadingSkeleton";
import { SearchInput } from "@/core/features/admin/shared/SearchInput";
import { useIsMobile } from "@/core/hooks/use-mobile";
import { useDebounce } from "@/core/hooks/useDebounce";
import { usePaginationQuery } from "@/core/hooks/usePaginationQuery";
import { useProducts, useRemoveProduct } from "@/core/services/domains/products/products-queries";

function DesktopProductsView() {
  const router = useRouter();
  const remove = useRemoveProduct();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput.trim(), 300);

  const { page, size, setPagination } = usePaginationQuery({
    resetDeps: [search],
  });

  const { data, isPending } = useProducts({
    page,
    pageSize: size,
    search: search || undefined,
  });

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
              router.push("/admin/products/create-update");
            }}
          >
            <PackagePlusIcon /> ایجاد محصول
          </Button>
        </PageActions>
      </PageHeader>

      <PageContent>
        <DataTable
          columns={columns}
          data={data?.data}
          pageCount={data?.meta?.totalPages}
          rowCount={data?.meta?.rowCount}
          isLoading={isPending || remove.isPending}
          pagination={{ page, size }}
          onPaginationChange={setPagination}
        />
      </PageContent>
    </Page>
  );
}

export default function ProductsPage() {
  const isMobile = useIsMobile(BREAKPOINTS.md);

  if (isMobile === undefined) {
    return <PanelLoadingSkeleton />;
  }

  if (isMobile) {
    return <MobileProductsView />;
  }

  return <DesktopProductsView />;
}
