"use client";

import { cn } from "cn";
import { Minus, Plus } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { toPersianNum } from "@/core/utils/helpers";

export interface CartQuantityStepperProps {
  quantity: number;
  maxStock: number;
  disabled?: boolean;
  isUnavailable?: boolean;
  itemTitle?: string;
  onIncrement: () => void;
  onDecrement: () => void;
  className?: string;
}

export function CartQuantityStepper({
  quantity,
  maxStock,
  disabled = false,
  isUnavailable = false,
  itemTitle,
  onIncrement,
  onDecrement,
  className,
}: CartQuantityStepperProps) {
  const isMaxReached =
    !isUnavailable &&
    Number.isFinite(maxStock) &&
    maxStock > 0 &&
    quantity >= maxStock;
  const disableIncrement = disabled || isMaxReached;
  const disableDecrement = disabled || quantity <= 1;

  return (
    <div
      role="group"
      aria-label={itemTitle ? `تعداد ${itemTitle}` : "تغییر تعداد کالا"}
      className={cn(
        "border-border inline-flex shrink-0 items-center gap-1 rounded-xl border p-1",
        disabled ? "bg-muted" : "bg-card",
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onIncrement}
        disabled={disableIncrement}
        aria-label="افزایش تعداد"
        className={cn(
          "h-8 w-8 rounded-lg",
          disableIncrement
            ? "text-muted-foreground/60 cursor-not-allowed"
            : "hover:bg-secondary",
        )}
      >
        <Plus className="size-3.5" aria-hidden="true" />
      </Button>

      <span
        aria-live="polite"
        className={cn(
          "font-vazir-bold min-w-7 text-center text-sm tabular-nums",
          disabled && "text-muted-foreground",
        )}
      >
        {toPersianNum(quantity)}
      </span>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onDecrement}
        disabled={disableDecrement}
        aria-label="کاهش تعداد"
        className={cn(
          "h-8 w-8 rounded-lg",
          disableDecrement
            ? "text-muted-foreground/60 cursor-not-allowed"
            : "hover:bg-secondary",
        )}
      >
        <Minus className="size-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
}
