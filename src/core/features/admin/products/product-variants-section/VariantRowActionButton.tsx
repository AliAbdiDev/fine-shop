"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { cn } from "@/core/utils/helpers";

type VariantRowActionButtonProps = {
  action: "add" | "remove";
  onAdd: () => void;
  onRemove: () => void;
  className?: string;
  iconClassName?: string;
};

/**
 * Shared add/remove row action button for mobile and desktop variant rows.
 */
export function VariantRowActionButton({
  action,
  onAdd,
  onRemove,
  className,
  iconClassName,
}: VariantRowActionButtonProps) {
  if (action === "add") {
    return (
      <Button
        type="button"
        size="icon"
        variant="secondary"
        aria-label="افزودن ترکیب"
        title="افزودن ترکیب"
        className={className}
        onClick={onAdd}
      >
        <PlusIcon className={iconClassName} />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      aria-label="حذف ترکیب"
      className={cn("text-destructive hover:text-destructive", className)}
      onClick={onRemove}
    >
      <Trash2Icon className={iconClassName} />
    </Button>
  );
}
