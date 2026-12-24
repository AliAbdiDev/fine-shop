"use client";

import { type ComponentProps, createContext, useContext } from "react";

import { FieldError } from "@/core/components/ui/field";

import { type FormFieldContextValue } from "./types";

export const FormFieldContext = createContext<FormFieldContextValue | null>(
  null,
);

export function useFormField() {
  const context = useContext(FormFieldContext);

  if (!context) {
    throw new Error("useFormField must be used inside <FormField>.");
  }

  return context;
}

export function FormFieldError({
  children,
  ...props
}: Omit<ComponentProps<typeof FieldError>, "errors">) {
  const { errorId, errors } = useFormField();

  if (children) {
    return (
      <FieldError id={errorId} {...props}>
        {children}
      </FieldError>
    );
  }

  return <FieldError id={errorId} errors={errors} {...props} />;
}
