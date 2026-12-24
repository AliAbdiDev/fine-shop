"use client";

import { type ComponentProps, type ReactNode, useId } from "react";

import {
  Controller,
  useFormContext,
  type Control,
  type ControllerFieldState,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/core/components/ui/field";

import { FormFieldContext, FormFieldError } from "./FormFieldContext";
import {
  type FieldNormalizer,
  type FormFieldContextValue,
  type NativeInputValue,
} from "./types";
import { collectFieldMessages, createNormalizedChangeHandler } from "./utils";

export type FormFieldControlProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = Omit<ControllerRenderProps<TFieldValues, TName>, "value"> & {
  value: NativeInputValue;
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

export type FormFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = Omit<ComponentProps<typeof Field>, "children"> & {
  name: TName;
  control?: Control<TFieldValues>;
  label?: ReactNode;
  description?: ReactNode;
  /**
   * Transform the input value before writing it to the form.
   * Defaults to `false` so Persian text remains untouched.
   */
  normalize?: FieldNormalizer | false;
  /**
   * Fallback value used when `field.value === undefined`.
   */
  emptyValue?: NativeInputValue;
  children: (props: {
    field: FormFieldControlProps<TFieldValues, TName>;
    fieldState: ControllerFieldState;
  }) => ReactNode;
};

export function FormField<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  label,
  description,
  normalize = false,
  emptyValue,
  orientation = "vertical",
  className,
  children,
  ...props
}: FormFieldProps<TFieldValues, TName>) {
  const formContext = useFormContext<TFieldValues>();
  const resolvedControl = control ?? formContext?.control;
  const id = useId();

  if (!resolvedControl) {
    throw new Error(
      "<FormField> needs a `control` prop or to be rendered inside <Form>.",
    );
  }

  const controlId = `${id}-control`;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;

  return (
    <Controller
      name={name}
      control={resolvedControl}
      render={({ field, fieldState }) => {
        const errors = collectFieldMessages(fieldState.error);
        const describedBy =
          [description ? descriptionId : null, errors.length ? errorId : null]
            .filter(Boolean)
            .join(" ")
            .trim() || undefined;

        const contextValue: FormFieldContextValue = {
          name,
          controlId,
          descriptionId,
          errorId,
          describedBy,
          invalid: fieldState.invalid,
          errors,
        };

        const rawValue: unknown = field.value;
        const value = (
          rawValue === undefined && emptyValue !== undefined
            ? emptyValue
            : rawValue
        ) as NativeInputValue;

        const controlNode = children({
          field: {
            ...field,
            value,
            onChange: createNormalizedChangeHandler(field.onChange, normalize),
            id: controlId,
            "aria-invalid": fieldState.invalid,
            "aria-describedby": describedBy,
          },
          fieldState,
        });

        const labelNode = label ? (
          <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
        ) : null;

        const descriptionNode = description ? (
          <FieldDescription id={descriptionId}>{description}</FieldDescription>
        ) : null;

        return (
          <FormFieldContext.Provider value={contextValue}>
            <Field
              orientation={orientation}
              data-invalid={fieldState.invalid || null}
              data-disabled={field.disabled || null}
              className={className}
              {...props}
            >
              {orientation === "vertical" ? (
                <>
                  {labelNode}
                  {controlNode}
                  {descriptionNode}
                  <FormFieldError />
                </>
              ) : (
                <>
                  {controlNode}
                  <FieldContent>
                    {labelNode}
                    {descriptionNode}
                    <FormFieldError />
                  </FieldContent>
                </>
              )}
            </Field>
          </FormFieldContext.Provider>
        );
      }}
    />
  );
}
