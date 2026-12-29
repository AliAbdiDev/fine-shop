"use client";

import * as React from "react";

import { cn } from "cn";
import { XIcon } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/core/components/ui/drawer";
import useHashBackClose from "@/core/hooks/useHashBackCloset";

import { OverlayActionButtons } from "./OverlayActionButtons";
import { type BaseOverlayDialogProps } from "./types";

export type DrawerDialogProps = BaseOverlayDialogProps;

const DRAWER_HASH = "#drawer";

/**
 * Drawer wrapper mirroring `ModalDialog` with browser/mobile back-button closing support.
 */
export const DrawerDialog = ({
  trigger,
  title,
  description,
  children,
  footer,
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
}: DrawerDialogProps) => {
  const [internalOpen, setInternalOpen] = React.useState(false);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setInternalOpen(nextOpen);
      }
      controlledOnOpenChange?.(nextOpen);
    },
    [isControlled, controlledOnOpenChange],
  );

  const handleHashClose = React.useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  useHashBackClose({
    open,
    onClose: handleHashClose,
    hash: DRAWER_HASH,
  });

  // Clean up our pushed hash if the component unmounts while still open.
  React.useEffect(() => {
    return () => {
      if (
        typeof window !== "undefined" &&
        window.location.hash === DRAWER_HASH &&
        (window.history.state as { __overlayHash?: string } | null)
          ?.__overlayHash === DRAWER_HASH
      ) {
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
      }
    };
  }, []);

  const onCloseRef = React.useRef(onClose);

  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const previousOpenRef = React.useRef(open);

  React.useEffect(() => {
    const previousOpen = previousOpenRef.current;

    if (previousOpen === true && open === false) {
      onCloseRef.current?.();
    }

    previousOpenRef.current = open;
  }, [open]);

  const hasHeader = Boolean(title || description);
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
        layout="stack"
      />
    ) : null);

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
      {trigger &&
        (React.isValidElement(trigger) ? (
          <DrawerTrigger render={trigger} />
        ) : (
          <DrawerTrigger>{trigger}</DrawerTrigger>
        ))}

      <DrawerContent>
        {hasHeader ? (
          <DrawerHeader
            className={cn(
              "px-4 pt-2 pb-4 text-start group-data-[swipe-axis=y]/drawer-popup:text-start",
              showClose && "pe-12",
            )}
          >
            {title ? (
              <DrawerTitle>{title}</DrawerTitle>
            ) : (
              <DrawerTitle className="sr-only">جزئیات</DrawerTitle>
            )}
            {description && (
              <DrawerDescription className="pt-0.5">
                {description}
              </DrawerDescription>
            )}
          </DrawerHeader>
        ) : (
          <DrawerTitle className="sr-only">جزئیات</DrawerTitle>
        )}

        {children && (
          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4",
              !hasHeader && showClose && "pt-12",
            )}
          >
            {children}
          </div>
        )}

        {resolvedFooter && (
          <DrawerFooter className="border-border border-t px-4 pt-4 pb-4">
            {resolvedFooter}
          </DrawerFooter>
        )}

        {showClose && (
          <DrawerClose
            render={
              <Button
                variant="ghost"
                className="bg-secondary absolute inset-e-4 top-4 z-10"
                size="icon-lg"
              />
            }
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DrawerClose>
        )}
      </DrawerContent>
    </Drawer>
  );
};
