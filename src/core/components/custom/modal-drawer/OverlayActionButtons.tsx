"use client";

import * as React from "react";

import { Button } from "@/core/components/ui/button";
import { cn } from "@/core/utils/helpers";

type OverlayActionButtonsProps = {
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: React.ComponentProps<typeof Button>["variant"];
  confirmLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
  onRequestClose: () => void;
  layout?: "stack" | "inline";
};

/**
 * Shared confirm/cancel action buttons for `DrawerDialog` and `ModalDialog`.
 */
export function OverlayActionButtons({
  confirmText = "تایید",
  cancelText = "انصراف",
  confirmVariant = "default",
  confirmLoading = false,
  onConfirm,
  onCancel,
  onRequestClose,
  layout = "stack",
}: OverlayActionButtonsProps) {
  const [isPending, setIsPending] = React.useState(false);
  const isBusy = confirmLoading || isPending;

  async function handleConfirm() {
    try {
      setIsPending(true);
      await onConfirm();
      onRequestClose();
    } catch {
      // Keep overlay open on error so caller toast/UI feedback remains visible.
    } finally {
      setIsPending(false);
    }
  }

  function handleCancel() {
    onCancel?.();
    onRequestClose();
  }

  const buttonClassName = layout === "stack" ? "min-h-11 w-full" : undefined;

  return (
    <div
      className={cn(
        layout === "stack"
          ? "flex flex-col gap-2"
          : "flex flex-row justify-end gap-2",
      )}
    >
      <Button
        type="button"
        variant={confirmVariant}
        loading={isBusy}
        onClick={() => void handleConfirm()}
        className={buttonClassName}
      >
        {confirmText}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={isBusy}
        onClick={handleCancel}
        className={buttonClassName}
      >
        {cancelText}
      </Button>
    </div>
  );
}
