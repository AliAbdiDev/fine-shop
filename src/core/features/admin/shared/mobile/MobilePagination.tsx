"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { toPersianNum } from "@/core/utils/helpers";

interface MobilePaginationProps {
  page: number;
  pageCount?: number | null;
  rowCount?: number | null;
  onPageChange: (nextPage: number) => void;
}

/**
 * Compact mobile pagination bar with 44px touch targets and Persian numerals.
 */
export function MobilePagination({
  page,
  pageCount,
  rowCount,
  onPageChange,
}: MobilePaginationProps) {
  const totalPages = pageCount && pageCount > 0 ? pageCount : 1;
  const canPrev = page > 1;
  const canNext = page < totalPages;

  if (totalPages <= 1 && !rowCount) {
    return null;
  }

  return (
    <div className="border-border bg-card flex flex-col gap-2.5 rounded-2xl border p-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-foreground font-medium">
          صفحه {toPersianNum(page)} از {toPersianNum(totalPages)}
        </span>
        {typeof rowCount === "number" && (
          <span className="text-muted-foreground">
            مجموع: {toPersianNum(rowCount)} مورد
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!canPrev}
          onClick={() => onPageChange(page - 1)}
          className="min-h-11 w-full"
        >
          <ChevronRightIcon className="size-4" aria-hidden="true" />
          <span>صفحه قبلی</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={!canNext}
          onClick={() => onPageChange(page + 1)}
          className="min-h-11 w-full"
        >
          <span>صفحه بعدی</span>
          <ChevronLeftIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
