"use client";

import { BREAKPOINTS } from "@/core/constants/breakpoints";
import { useIsMobile } from "@/core/hooks/use-mobile";

import { DrawerDialog } from "./DrawerDialog";
import { ModalDialog, type ModalDialogProps } from "./ModalDialog";

/**
 * Responsive overlay component that renders `DrawerDialog` below the
 * `tablet-sm` breakpoint (< 640px) and `ModalDialog` from `tablet-sm` upwards.
 */
export const ModalDrawer = ({ size, trigger, ...props }: ModalDialogProps) => {
  const isMobile = useIsMobile(BREAKPOINTS["tablet-sm"]);

  if (isMobile === undefined) {
    return trigger ? <>{trigger}</> : null;
  }

  if (isMobile) {
    return <DrawerDialog trigger={trigger} {...props} />;
  }

  return <ModalDialog trigger={trigger} size={size} {...props} />;
};
