"use client";

import * as React from "react";

import { type Route } from "next";

import Link from "next/link";

import { ArrowRight, Loader2, SearchX } from "lucide-react";
import { useInView } from "react-intersection-observer";

import { Button } from "@/core/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/core/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/core/components/ui/popover";
import { ROUTES } from "@/core/constants/misc";
import { type ProductListItemResponse } from "@/core/contracts/product";
import { useDebounce } from "@/core/hooks/useDebounce";
import useHashBackClose from "@/core/hooks/useHashBackCloset";
import { useInfiniteProducts } from "@/core/services/domains/products/products-queries";
import { cn } from "@/core/utils/helpers";

export interface ProductCommandDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (product: ProductListItemResponse) => void;
  trigger?: React.ReactNode;

  /** تعداد آیتم در هر صفحه (default: 20) */
  pageSize?: number;
  /** تاخیر دیبانس سرچ به میلی‌ثانیه (default: 350) */
  debounceMs?: number;
  className?: string;
}

/* ─────────────────────────────────────────────
   Product Item — فقط نام
   ───────────────────────────────────────────── */
function ProductCommandItem({
  product,
  onSelect,
}: {
  product: ProductListItemResponse;
  onSelect: (product: ProductListItemResponse) => void;
}) {
  const isDisabled = !product.isAvailable || product.stock <= 0;

  return (
    <CommandItem
      value={String(product.id)}
      disabled={isDisabled}
      onSelect={() => onSelect(product)}
      className="my-1.5 p-0"
    >
      <Link
        href={(ROUTES.SHOP + "/" + String(product.id)) as Route}
        className="block size-full cursor-pointer px-4 py-2.5"
        onClick={() => onSelect(product)}
      >
        <span className="truncate text-sm">{product.title}</span>
      </Link>
    </CommandItem>
  );
}

/* ─────────────────────────────────────────────
   Inner Command (remounts on popover open)
   ───────────────────────────────────────────── */
function ProductCommand({
  onSelect,
  pageSize,
  debounceMs,
  onOpen,
}: {
  onSelect: (product: ProductListItemResponse) => void;
  pageSize: number;
  debounceMs: number;
  onOpen: (v: boolean) => void;
}) {
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search.trim(), debounceMs);

  const hasSearch = debouncedSearch.length > 0;

  const {
    data,
    isLoading,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteProducts(
    {
      search: debouncedSearch,
      page_size: pageSize,
    },
    { enabled: hasSearch, gcTime: 0 },
  );

  const products = React.useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );

  const { ref: sentinelRef, inView } = useInView({
    rootMargin: "120px 0px",
    threshold: 0,
  });

  React.useEffect(() => {
    if (hasSearch && inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasSearch, inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const showLoading = hasSearch && isLoading;
  const showError = hasSearch && isError;
  const showEmpty =
    hasSearch && !isLoading && !isError && products.length === 0;
  const showResults = hasSearch && products.length > 0;

  return (
    <Command
      shouldFilter={false}
      className="**:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium"
    >
      <div className="flex w-full items-center gap-1 pb-2">
        <Button
          variant="secondary"
          className="shrink-0"
          onClick={() => onOpen(false)}
        >
          <ArrowRight />
        </Button>

        <CommandInput
          wrapperClassName="flex-1 min-w-0"
          inputGroupClassName="h-11! md:h-10! md:rounded-lg!"
          className="w-full!"
          value={search}
          onValueChange={setSearch}
          autoFocus
          placeholder="دنبال چه محصولی می‌گردید؟"
        />
      </div>

      <CommandList key={debouncedSearch} className="max-h-[min(60vh,20rem)]">
        {/* بدون سرچ: فقط راهنما */}
        {!hasSearch && (
          <div className="text-muted-foreground px-4 py-8 text-center text-sm">
            برای جستجو، نام محصول را تایپ کنید.
          </div>
        )}

        {/* لودینگ اولیه */}
        {showLoading && (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="text-muted-foreground size-4 animate-spin" />
          </div>
        )}

        {/* خطا */}
        {showError && (
          <div className="text-destructive px-4 py-8 text-center text-sm">
            خطا در دریافت محصولات. لطفاً دوباره تلاش کنید.
          </div>
        )}

        {/* نتیجه خالی */}
        {showEmpty && (
          <CommandEmpty className="py-8 text-center text-sm">
            <SearchX className="mx-auto mb-2 size-6 opacity-60" />
            محصولی با این مشخصات پیدا نشد.
          </CommandEmpty>
        )}

        {/* نتایج */}
        {showResults && (
          <CommandGroup heading="نتایج جستجو">
            {products.map((product) => (
              <ProductCommandItem
                key={product?.id}
                product={product}
                onSelect={onSelect}
              />
            ))}
          </CommandGroup>
        )}

        {/* Load more sentinel */}
        {hasSearch && hasNextPage && (
          <div
            ref={sentinelRef}
            className="flex items-center justify-center py-4"
          >
            {isFetchingNextPage && (
              <Loader2 className="text-muted-foreground size-4 animate-spin" />
            )}
          </div>
        )}
      </CommandList>
    </Command>
  );
}

/* ─────────────────────────────────────────────
   Public Popover
   ───────────────────────────────────────────── */

export function ProductCommandDialog({
  open: openProp,
  onOpenChange: onOpenChangeProp,
  trigger,
  onSelect,
  pageSize = 20,
  debounceMs = 350,
  className,
}: ProductCommandDialogProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : internalOpen;

  const setOpen = React.useCallback(
    (value: boolean) => {
      if (!isControlled) setInternalOpen(value);
      onOpenChangeProp?.(value);
    },
    [isControlled, onOpenChangeProp],
  );

  const handleClose = React.useCallback(() => {
    setOpen(false);
  }, [setOpen]);

  const { closeWithoutBack } = useHashBackClose({
    open,
    onClose: handleClose,
    hash: "#search",
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {trigger ? (
        <PopoverTrigger render={<span>{trigger}</span>} nativeButton={false} />
      ) : null}

      <PopoverContent
        align="center"
        sideOffset={-43}
        initialFocus={false}
        className={cn(
          "w-(--anchor-width) min-w-[18rem] md:w-md",
          "overflow-hidden p-0",
          className,
        )}
      >
        <ProductCommand
          onOpen={setOpen}
          onSelect={(product) => {
            // اگر onSelect کاربر را به صفحه محصول هدایت می‌کند، از closeWithoutBack استفاده کنید
            closeWithoutBack();
            onSelect?.(product);
          }}
          pageSize={pageSize}
          debounceMs={debounceMs}
        />
      </PopoverContent>
    </Popover>
  );
}
