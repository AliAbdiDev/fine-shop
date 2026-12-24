"use client";

import { type ComponentProps, type ReactNode } from "react";

import { cn } from "cn";

import { FieldDescription } from "@/core/components/ui/field";

export function FormFieldSet({
  legend,
  description,
  className,
  children,
  ...props
}: ComponentProps<"fieldset"> & {
  legend?: ReactNode;
  description?: ReactNode;
}) {
  return (
    <fieldset
      data-slot="form-fieldset"
      className={cn("flex w-full min-w-0 flex-col gap-4", className)}
      {...props}
    >
      {legend ? (
        <legend className="text-sm leading-snug font-medium">{legend}</legend>
      ) : null}

      {description ? <FieldDescription>{description}</FieldDescription> : null}

      {children}
    </fieldset>
  );
}
