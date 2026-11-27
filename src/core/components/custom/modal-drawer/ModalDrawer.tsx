"use client";

import { BREAKPOINTS } from "@/core/constants/misc";
import { useIsMobile } from "@/core/hooks/use-mobile";

import { DrawerDialog } from "./DrawerDialog";
import { ModalDialog, type ModalDialogProps } from "./ModalDialog";

export type ModalDrawerProps = ModalDialogProps;

/**
 * Responsive overlay component that renders `DrawerDialog` below Tailwind's `sm`
 * breakpoint (< 640px) and `ModalDialog` from `sm` upwards.
 */
export const ModalDrawer = ({
  size,
  trigger,
  ...props
}: ModalDrawerProps) => {
  const isMobile = useIsMobile(BREAKPOINTS.sm);

  if (isMobile === undefined) {
    return trigger ? <>{trigger}</> : null;
  }

  if (isMobile) {
    return <DrawerDialog trigger={trigger} {...props} />;
  }

  return <ModalDialog trigger={trigger} size={size} {...props} />;
};
