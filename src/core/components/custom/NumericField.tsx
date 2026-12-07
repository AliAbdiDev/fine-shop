"use client";

import * as React from "react";

import {
  type Control,
  Controller,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { Field, FieldError, FieldLabel } from "@/core/components/ui/field";
import { Input } from "@/core/components/ui/input";
import { digitsArToEn, digitsFaToEn, toPersianNum } from "@/core/utils/helpers";

function normalizeNumericInput(raw: string): string {
  const asciiDigits = digitsArToEn(digitsFaToEn(raw)).replace(/\D/g, "");
  return asciiDigits.replace(/^0+(?=\d)/, "");
}

function formatNumericDisplay(value: unknown): string {
  if (value === undefined || value === null) return "";
  const str = String(value).trim();
  if (!str) return "";
  const normalized = normalizeNumericInput(str);
  return normalized === "" ? "" : toPersianNum(normalized, true);
}

type NumericFieldBaseProps = {
  id?: string;
  label?: string;
  ariaLabel?: string;
  error?: string;
  placeholder?: string;
  inputClassName?: string;
  onBlurField?: () => void;
  children?: React.ReactNode;
};

type ControlledRhfNumericFieldProps<TFieldValues extends FieldValues> =
  NumericFieldBaseProps & {
    control: Control<TFieldValues>;
    name: FieldPath<TFieldValues>;
    value?: never;
    onValueChange?: never;
  };

type DirectNumericFieldProps = NumericFieldBaseProps & {
  control?: never;
  name?: never;
  value: string | number | undefined;
  onValueChange: (nextAsciiDigits: string) => void;
};

type NumericFieldProps<TFieldValues extends FieldValues> =
  | ControlledRhfNumericFieldProps<TFieldValues>
  | DirectNumericFieldProps;

/**
 * Numeric input displaying Persian grouped digits while storing normalized ASCII digits without leading zeros.
 */
export function NumericField<TFieldValues extends FieldValues>(
  props: NumericFieldProps<TFieldValues>,
) {
  const {
    id,
    label,
    ariaLabel,
    error,
    placeholder = "۰",
    inputClassName,
    onBlurField,
    children,
  } = props;

  const renderInput = (
    rawValue: unknown,
    onChangeValue: (next: string) => void,
    onBlur?: () => void,
  ) => (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      aria-label={!label ? ariaLabel : undefined}
      placeholder={placeholder}
      aria-invalid={Boolean(error)}
      className={inputClassName}
      value={formatNumericDisplay(rawValue)}
      onBlur={() => {
        onBlur?.();
        onBlurField?.();
      }}
      onChange={(e) => onChangeValue(normalizeNumericInput(e.target.value))}
    />
  );

  const controlNode = (
    <>
      {props.onValueChange !== undefined ? (
        renderInput(props.value, props.onValueChange)
      ) : (
        <Controller
          control={props.control}
          name={props.name}
          render={({ field }) =>
            renderInput(field.value, field.onChange, field.onBlur)
          }
        />
      )}
      {children}
      {error && <FieldError>{error}</FieldError>}
    </>
  );

  if (label) {
    return (
      <Field>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {controlNode}
      </Field>
    );
  }

  return <div className="flex flex-col gap-1.5">{controlNode}</div>;
}
