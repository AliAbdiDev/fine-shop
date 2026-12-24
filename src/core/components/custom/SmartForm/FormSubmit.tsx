"use client";

import { type ComponentProps, type ReactNode } from "react";

import { cn } from "cn";
import { Loader2 } from "lucide-react";
import { useFormState } from "react-hook-form";

import { Button } from "@/core/components/ui/button";

type FormSubmitState = {
  isSubmitting: boolean;
  isDirty: boolean;
  isValid: boolean;
};

export function FormSubmit({
  disabled,
  requireDirty = false,
  children,
  className,
  loading,
  ...props
}: Omit<ComponentProps<typeof Button>, "children"> & {
  asChild?: boolean;
  requireDirty?: boolean;
  loading?: boolean;
  children: ReactNode | ((state: FormSubmitState) => ReactNode);
}) {
  const { isSubmitting, isDirty, isValid } = useFormState();
  const state: FormSubmitState = { isSubmitting, isDirty, isValid };

  const isDisabled =
    disabled || isSubmitting || (requireDirty && !isDirty) || false;

  const content = typeof children === "function" ? children(state) : children;

  const isLoading = isSubmitting || loading;

  return (
    <Button
      type="submit"
      disabled={isDisabled}
      data-slot="form-submit"
      data-submitting={isSubmitting || null}
      className={cn(isLoading && "pointer-events-none opacity-50", className)}
      {...props}
    >
      {content}
      {isLoading && <Loader2 className="animate-spin" />}
    </Button>
  );
}
