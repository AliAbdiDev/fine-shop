"use client";

import { type ComponentProps } from "react";

import { cn } from "cn";
import { useFormState } from "react-hook-form";

import { type FieldMessage } from "./types";

export function FormError({
  className,
  children,
  ...props
}: ComponentProps<"p">) {
  const { errors } = useFormState();
  const message = (errors.root as FieldMessage | undefined)?.message;
  const content = children ?? message;

  if (!content) {
    return null;
  }

  return (
    <p
      role="alert"
      data-slot="form-error"
      className={cn("text-destructive text-sm font-medium", className)}
      {...props}
    >
      {content}
    </p>
  );
}
