"use client";

import { Trash2Icon } from "lucide-react";

import { ResponsiveSwitch } from "@/core/components/custom/layout/ResponsiveSwitch";
import { Button } from "@/core/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/core/components/ui/table";

import { AttributeValueBadges } from "./AttributeValueBadges";
import { type SelectedAttributesListProps } from "./types";

/**
 * Displays selected product attributes as cards on mobile and a table on desktop.
 */
export function SelectedAttributesList({
  attributes,
  onRemoveAttribute,
  onRemoveValue,
}: SelectedAttributesListProps) {
  if (attributes.length === 0) return null;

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

          <AttributeValueBadges
            attrKey={att.key}
            attrLabel={att.label}
            values={att.values}
            onRemoveValue={onRemoveValue}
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
                <AttributeValueBadges
                  attrKey={att.key}
                  attrLabel={att.label}
                  values={att.values}
                  onRemoveValue={onRemoveValue}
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
