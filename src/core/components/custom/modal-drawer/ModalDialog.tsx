"use client";

import * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/core/components/ui/dialog";
import useHashBackClose from "@/core/hooks/useHashBackCloset";

import { OverlayActionButtons } from "./OverlayActionButtons";
import { type BaseOverlayDialogProps } from "./types";

export type ModalDialogProps = BaseOverlayDialogProps & {
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
};

const sizeClasses: Record<NonNullable<ModalDialogProps["size"]>, string> = {
  sm: "tablet-sm:max-w-sm",
  md: "tablet-sm:max-w-md",
  lg: "tablet-sm:max-w-lg",
  xl: "tablet-sm:max-w-xl",
  "2xl": "tablet-sm:max-w-3xl",
};

export const ModalDialog = ({
  trigger,
  title,
  description,
  children,
  footer,
  size = "lg",
  showClose = true,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onClose,
  confirmText,
  cancelText,
  confirmVariant,
  confirmLoading,
  onConfirm,
  onCancel,
}: ModalDialogProps) => {
  const [internalOpen, setInternalOpen] = React.useState(false);

  const isControlled =
    controlledOpen !== undefined && controlledOnOpenChange !== undefined;

  const open = isControlled ? controlledOpen : internalOpen;

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isControlled) {
        controlledOnOpenChange?.(nextOpen);
      } else {
        setInternalOpen(nextOpen);
      }
    },
    [isControlled, controlledOnOpenChange],
  );

  const handleHashClose = React.useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  useHashBackClose({
    open,
    onClose: handleHashClose,
    hash: "#modal",
  });

  const previousOpenRef = React.useRef(open);

  React.useEffect(() => {
    const previousOpen = previousOpenRef.current;

    if (previousOpen === true && open === false) {
      onClose?.();
    }

    previousOpenRef.current = open;
  }, [open, onClose]);

  const resolvedFooter =
    footer ??
    (onConfirm ? (
      <OverlayActionButtons
        confirmText={confirmText}
        cancelText={cancelText}
        confirmVariant={confirmVariant}
        confirmLoading={confirmLoading}
        onConfirm={onConfirm}
        onCancel={onCancel}
        onRequestClose={() => handleOpenChange(false)}
        layout="inline"
      />
    ) : null);

  const hasBody = Boolean(children);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger render={trigger as React.ReactElement} />}

      <DialogContent showCloseButton={showClose} className={sizeClasses[size]}>
        {(title || description) && (
          <DialogHeader
            className={hasBody ? "border-border border-b pb-4" : undefined}
          >
            {title && <DialogTitle>{title}</DialogTitle>}
            {description && (
              <DialogDescription className="pt-0.5">
                {description}
              </DialogDescription>
            )}
          </DialogHeader>
        )}

        {hasBody && <div className="py-2">{children}</div>}

        {resolvedFooter && (
          <DialogFooter
            className={hasBody ? "border-border border-t pt-4" : undefined}
          >
            {resolvedFooter}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};
