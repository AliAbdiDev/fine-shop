"use client";

import { XIcon } from "lucide-react";

import { ColorSwatchDot } from "@/core/components/custom/ColorSwatchDot";
import { Badge } from "@/core/components/ui/badge";
import { isColorAttribute } from "@/core/utils/color-palette";
import { cn } from "@/core/utils/helpers";

import { type AttributeValueBadgesProps } from "./types";

/**
 * Renders removable badges for an attribute's selected values.
 */
export function AttributeValueBadges({
  attrKey,
  attrLabel,
  values,
  onRemoveValue,
  compact = false,
}: AttributeValueBadgesProps) {
  const showColorDot = isColorAttribute(attrKey, attrLabel);

  return (
    <div className={cn("flex flex-wrap", compact ? "gap-1.5" : "gap-2")}>
      {values.map((val) => (
        <Badge
          key={val.value}
          variant="secondary"
          className={cn(
            "gap-1.5",
            compact ? "pe-1" : "h-8 px-2.5 pe-1.5",
          )}
        >
          {showColorDot && (
            <ColorSwatchDot label={val.label} value={val.value} size="xs" />
          )}
          <span>{val.label}</span>
          <button
            type="button"
            aria-label={`حذف مقدار ${val.label}`}
            onClick={() => onRemoveValue(attrKey, val.value)}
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
