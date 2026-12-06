import type * as React from "react";

import { type Button } from "@/core/components/ui/button";

export type BaseOverlayDialogProps = {
  trigger?: React.ReactNode;
  title?: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  showClose?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: React.ComponentProps<typeof Button>["variant"];
  confirmLoading?: boolean;
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
};
