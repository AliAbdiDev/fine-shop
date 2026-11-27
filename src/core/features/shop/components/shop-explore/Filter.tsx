"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Search, X } from "lucide-react";

import { ColorSelectGroup } from "@/core/components/custom/ColorSelectGroup";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/core/components/ui/accordion";
import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { Checkbox } from "@/core/components/ui/checkbox";
import { Input } from "@/core/components/ui/input";
import { Label } from "@/core/components/ui/label";
import { ScrollArea } from "@/core/components/ui/scroll-area";
import { useDebouncedCallback } from "@/core/hooks/useDebounce";
import { type EntityId } from "@/core/types/entities.types";
import { cn, toPersianNum } from "@/core/utils/helpers";

import {
  mapColorsToSwatchOptions,
  type RawColorAttribute,
} from "./colorPalette";
import { type ArrayFilterKey } from "./filterSearchParams";
import { useFilters } from "./useFilters";

/* ─────────────────────────────────────────────
   Types & Helpers
   ───────────────────────────────────────────── */

export interface FilterOption {
  id: EntityId;
  name: string;
  slug: string;
  count?: number;
}

export type ColorOption = RawColorAttribute;
export interface FilterSidebarProps {
  colors?: ColorOption[];
  materials?: FilterOption[];
  sizes?: FilterOption[];
  maxPrice: number;
  className?: string;
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\D/g, "");
}

/* ─────────────────────────────────────────────
   Section wrapper
   ───────────────────────────────────────────── */

function FilterSection({
  value,
  title,
  children,
}: {
  value: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <AccordionItem value={value} className="border-b-0 bg-transparent!">
      <AccordionTrigger className="font-vazir-bold bg-transparent py-3 text-sm hover:no-underline">
        {title}
      </AccordionTrigger>

      <AccordionContent className="bg-transparent pt-1 pb-4">
        {children}
      </AccordionContent>
    </AccordionItem>
  );
}

/* ─────────────────────────────────────────────
   Checkbox list
   ───────────────────────────────────────────── */

function CheckboxList({
  paramKey,
  options,
  searchable = false,
  maxVisible = 4,
}: {
  paramKey: ArrayFilterKey;
  options: FilterOption[];
  searchable?: boolean;
  maxVisible?: number;
}) {
  const { filters, toggleArray } = useFilters();
  const selected = filters[paramKey] ?? [];

  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  const filtered = query
    ? options.filter((option) =>
        option.name.toLowerCase().includes(query.toLowerCase()),
      )
    : options;

  const visible = expanded ? filtered : filtered.slice(0, maxVisible);
  const hasMore = !query && filtered.length > maxVisible;
  const hiddenCount = filtered.length - maxVisible;

  return (
    <div className="w-full min-w-0 space-y-3">
      {searchable && (
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2" />

          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو…"
            className="h-8 pr-9 text-xs"
          />
        </div>
      )}

      <ul className="w-full space-y-2.5">
        {visible.map((option) => {
          const id = `${paramKey}-${option.id}`;
          const checked = selected.includes(option.slug);

          return (
            <li
              key={option.id}
              className="hover:bg-primary/10 w-full rounded-md duration-150"
            >
              <Label
                htmlFor={id}
                className="flex size-full cursor-pointer items-center gap-2.5 px-1.5 py-1.5"
              >
                <Checkbox
                  id={id}
                  checked={checked}
                  onCheckedChange={() => toggleArray(paramKey, option.slug)}
                  className="size-4"
                />

                <span
                  title={option.name}
                  className="sm:text-2sm truncate text-xs"
                >
                  {option.name}
                </span>

                {option.count != null && (
                  <span className="text-muted-foreground mr-auto shrink-0 text-[10px] tabular-nums">
                    {toPersianNum(option.count)}
                  </span>
                )}
              </Label>
            </li>
          );
        })}
      </ul>

      {hasMore && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => setExpanded((value) => !value)}
          className="text-xs"
        >
          {expanded
            ? "نمایش کمتر"
            : `نمایش ${toPersianNum(hiddenCount)} مورد دیگر`}
        </Button>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Price
   ───────────────────────────────────────────── */
function PriceFilter({ maxPrice }: { maxPrice: number }) {
  const { filters, setPriceRange } = useFilters();

  const minVal = filters.min_price?.toString() ?? "";
  const maxVal = filters.max_price?.toString() ?? "";

  const [min, setMin] = useState(minVal);
  const [prevMinVal, setPrevMinVal] = useState(minVal);

  if (minVal !== prevMinVal) {
    setPrevMinVal(minVal);
    setMin(minVal);
  }

  const [max, setMax] = useState(maxVal);
  const [prevMaxVal, setPrevMaxVal] = useState(maxVal);

  if (maxVal !== prevMaxVal) {
    setPrevMaxVal(maxVal);
    setMax(maxVal);
  }

  const applyRange = (nextMin: string, nextMax: string) => {
    setPriceRange(
      nextMin ? Number(nextMin) : null,
      nextMax ? Number(nextMax) : null,
    );
  };

  const debouncedApply = useDebouncedCallback(applyRange, 1400);

  useEffect(() => {
    debouncedApply.cancel();
  }, [minVal, maxVal, debouncedApply]);

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextMin = normalizeDigits(e.target.value);
    setMin(nextMin);
    debouncedApply(nextMin, max);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextMax = normalizeDigits(e.target.value);
    setMax(nextMax);
    debouncedApply(min, nextMax);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      debouncedApply.cancel();
      applyRange(min, max);
    }
  };

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center gap-2">
        <Input
          type="text"
          inputMode="numeric"
          value={toPersianNum(min)}
          onChange={handleMinChange}
          onKeyDown={handleKeyDown}
          placeholder="از"
          className="h-9 min-w-0 flex-1 text-xs"
        />

        <span className="text-muted-foreground shrink-0 text-xs">تا</span>

        <Input
          type="text"
          inputMode="numeric"
          value={toPersianNum(max)}
          onChange={handleMaxChange}
          onKeyDown={handleKeyDown}
          placeholder="تا"
          className="h-9 min-w-0 flex-1 text-xs"
        />
      </div>

      <p className="text-muted-foreground text-[10px]">
        حداکثر تا {toPersianNum(maxPrice)} تومان
      </p>
    </div>
  );
}
/* ─────────────────────────────────────────────
   Color
   ───────────────────────────────────────────── */

function ColorFilter({ colors }: { colors: ColorOption[] }) {
  const { filters, toggleArray } = useFilters();
  const swatchOptions = useMemo(
    () => mapColorsToSwatchOptions(colors),
    [colors],
  );

  return (
    <ColorSelectGroup
      options={swatchOptions}
      selected={filters.color ?? []}
      onToggle={(slug) => toggleArray("color", slug)}
    />
  );
}

/* ─────────────────────────────────────────────
   Header
   ───────────────────────────────────────────── */

function FilterHeader({ className }: { className?: string }) {
  const { activeCount, clearFilters } = useFilters();

  return (
    <div
      className={cn("mb-2 flex items-center justify-between gap-2", className)}
    >
      <div className="flex min-w-0 items-center gap-2">
        <h2 className="font-vazir-bold truncate text-sm">فیلترها</h2>

        {activeCount > 0 && (
          <Badge
            variant="secondary"
            className="h-5 shrink-0 px-1.5 text-[10px]"
          >
            {toPersianNum(activeCount)}
          </Badge>
        )}
      </div>

      {activeCount > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          className="text-muted-foreground hover:text-destructive h-7 shrink-0 gap-1 px-2 text-[11px]"
        >
          <X className="h-3 w-3" />
          پاک کردن
        </Button>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Content
   ───────────────────────────────────────────── */

function FilterContent({
  colors,
  materials,
  sizes,
  maxPrice,
}: Omit<FilterSidebarProps, "className">) {
  return (
    <>
      <FilterHeader className="pb-2" />

      <Accordion multiple className="border-none" defaultValue={["price"]}>
        <FilterSection value="price" title="قیمت">
          <PriceFilter maxPrice={maxPrice} />
        </FilterSection>

        {colors && colors.length > 0 && (
          <FilterSection value="color" title="رنگ">
            <ColorFilter colors={colors} />
          </FilterSection>
        )}

        {materials && materials.length > 0 && (
          <FilterSection value="material" title="جنس">
            <CheckboxList paramKey="material" options={materials} searchable />
          </FilterSection>
        )}

        {sizes && sizes.length > 0 && (
          <FilterSection value="size" title="سایز">
            <CheckboxList paramKey="size" options={sizes} searchable />
          </FilterSection>
        )}
      </Accordion>
    </>
  );
}

/* ─────────────────────────────────────────────
   Exports
   ───────────────────────────────────────────── */

export function FilterSidebar(props: FilterSidebarProps) {
  return (
    <aside
      className={cn(
        "bg-card border-border sticky top-4 hidden h-fit w-79 shrink-0 overflow-hidden rounded-lg border lg:block",
        props.className,
      )}
    >
      <ScrollArea className="h-[calc(100vh-2rem)]">
        <div className="p-4">
          <FilterContent {...props} />
        </div>
      </ScrollArea>
    </aside>
  );
}

export function MobileFilterTrigger({
  onOpen,
  activeCount,
}: {
  onOpen: () => void;
  activeCount: number;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onOpen}
      className="gap-2 lg:hidden"
    >
      فیلترها
      {activeCount > 0 && (
        <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
          {toPersianNum(activeCount)}
        </Badge>
      )}
    </Button>
  );
}

export function MobileFilterPanel(props: FilterSidebarProps) {
  return (
    <div className="w-full px-4 pb-6">
      <FilterContent {...props} />
    </div>
  );
}
