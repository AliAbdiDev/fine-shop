import {
  type FieldPath,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import { type z } from "zod";

export type FormSchema = z.ZodType<FieldValues, FieldValues>;

// Without `& FieldValues` so keyof stays a real union for FieldPath.
export type SchemaInput<TSchema extends FormSchema> = z.input<TSchema>;

export type SchemaOutput<TSchema extends FormSchema> = z.output<TSchema>;

export type FormApi<TSchema extends FormSchema> = UseFormReturn<
  SchemaInput<TSchema>,
  unknown,
  SchemaOutput<TSchema>
>;

export type FieldMessage = { message?: string };

// Native-element-compatible value union for Zod 4 `z.coerce.number()` inputs.
export type NativeInputValue = string | number | readonly string[] | undefined;

export type FieldNormalizer = (value: string) => string;

export type ServerErrorPayload<TFieldValues extends FieldValues> = {
  message?: string;
  fields?: Partial<Record<FieldPath<TFieldValues>, string | string[]>>;
};

export type FormFieldContextValue = {
  name: string;
  controlId: string;
  descriptionId: string;
  errorId: string;
  describedBy: string | undefined;
  invalid: boolean;
  errors: FieldMessage[];
};
