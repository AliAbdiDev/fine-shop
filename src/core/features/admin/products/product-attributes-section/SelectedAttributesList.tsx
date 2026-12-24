"use client";

import { isEmptyArray } from "@sindresorhus/is";
import { cn } from "cn";
import { Trash2Icon, XIcon } from "lucide-react";

import { ResponsiveSwitch } from "@/core/components/custom/layout/ResponsiveSwitch";
import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/core/components/ui/table";
import {
  type ProductAttributeResponse,
  type ProductAttributeValueResponse,
} from "@/core/contracts/product";

type ValueBadgesProps = {
  values: ProductAttributeValueResponse[];
  onRemove: (value: string) => void;
  compact?: boolean;
};

function ValueBadges({ values, onRemove, compact = false }: ValueBadgesProps) {
  return (
    <div className={cn("flex flex-wrap", compact ? "gap-1.5" : "gap-2")}>
      {values.map((val) => (
        <Badge
          key={val.value}
          variant="secondary"
          className={cn("gap-1.5", compact ? "pe-1" : "h-8 px-2.5 pe-1.5")}
        >
          <span>{val.label}</span>
          <button
            type="button"
            aria-label={`حذف مقدار ${val.label}`}
            onClick={() => onRemove(val.value)}
            className={cn(
              "text-muted-foreground hover:text-foreground rounded-full transition-colors",
              compact ? "p-0.5" : "p-1",
            )}
          >
            <XIcon className={compact ? "size-3" : "size-3.5"} />
          </button>
        </Badge>
      ))}
    </div>
  );
}

type SelectedAttributesListProps = {
  attributes: ProductAttributeResponse[];
  onRemoveAttribute: (key: string) => void;
  onRemoveValue: (attrKey: string, value: string) => void;
};

export function SelectedAttributesList({
  attributes,
  onRemoveAttribute,
  onRemoveValue,
}: SelectedAttributesListProps) {
  if (isEmptyArray(attributes)) return null;

  const mobileList = (
    <div className="flex flex-col gap-3">
      {attributes.map((att) => (
        <div
          key={att.key}
          className="border-border bg-muted/20 flex flex-col gap-3 rounded-2xl border p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-vazir-bold text-foreground text-sm">
              {att.label || att.key}
            </span>
          </div>

          <ValueBadges
            values={att.values}
            onRemove={(value) => onRemoveValue(att.key, value)}
          />

          <Button
            type="button"
            variant="destructive"
            onClick={() => onRemoveAttribute(att.key)}
            className="min-h-11 w-full"
          >
            <Trash2Icon data-icon="inline-start" />
            حذف ویژگی
          </Button>
        </div>
      ))}
    </div>
  );

  const desktopTable = (
    <div className="border-border overflow-hidden rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>نام ویژگی</TableHead>
            <TableHead>مقادیر انتخاب‌شده</TableHead>
            <TableHead className="w-24 text-center">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {attributes.map((att) => (
            <TableRow key={att.key}>
              <TableCell className="font-medium">
                {att.label || att.key}
              </TableCell>
              <TableCell className="whitespace-normal">
                <ValueBadges
                  values={att.values}
                  onRemove={(value) => onRemoveValue(att.key, value)}
                  compact
                />
              </TableCell>
              <TableCell className="text-center">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => onRemoveAttribute(att.key)}
                >
                  <Trash2Icon data-icon="inline-start" />
                  حذف
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return <ResponsiveSwitch mobile={mobileList} desktop={desktopTable} />;
}
