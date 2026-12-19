"use client";

import { createContext, useContext, useEffect, useId } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  format as formatWithJalali,
  isValid as isValidDate,
  parse as parseWithJalali,
} from "date-fns-jalali";
import { Loader2 } from "lucide-react";
import {
  Controller,
  FormProvider,
  useForm,
  useFormContext,
  useFormState,
  useWatch,
  type Control,
  type ControllerFieldState,
  type ControllerRenderProps,
  type DefaultValues,
  type FieldPath,
  type FieldPathValue,
  type FieldValues,
  type Resolver,
  type SubmitErrorHandler,
  type SubmitHandler,
  type UseFormProps,
  type UseFormReturn,
  type UseFormSetError,
} from "react-hook-form";
import { z } from "zod";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/core/components/ui/field";
import { digitsArToEn, digitsFaToEn } from "@/core/utils/helpers";
import { cn } from "@/core/utils/helpers";

import { Button } from "../ui/button";

/* -------------------------------------------------------------------------- */
/*                                   types                                    */
/* -------------------------------------------------------------------------- */

type FormSchema = z.ZodType<FieldValues, FieldValues>;

// ✅ FIX (1): بدون `& FieldValues` — این intersection باعث می‌شد
// keyof به `string | number` پهن شود و FieldPath دیگر union واقعی نباشد.
type SchemaInput<TSchema extends FormSchema> = z.input<TSchema>;

type SchemaOutput<TSchema extends FormSchema> = z.output<TSchema>;

type FormApi<TSchema extends FormSchema> = UseFormReturn<
  SchemaInput<TSchema>,
  unknown,
  SchemaOutput<TSchema>
>;

type FieldMessage = { message?: string };

// ✅ FIX (2): مقدار سازگار با المان‌های بومی HTML.
// Zod 4 برای `z.coerce.number()` نوع input را `unknown` می‌کند که با
// `<Input>` سازگار نیست. این union جلوی خطای assignability را می‌گیرد.
type NativeInputValue = string | number | readonly string[] | undefined;

/* -------------------------------------------------------------------------- */
/*                              error collection                              */
/* -------------------------------------------------------------------------- */

const IGNORED_ERROR_KEYS = new Set(["ref", "message", "type", "types"]);

function collectFieldMessages(
  error: unknown,
  messages: FieldMessage[] = [],
): FieldMessage[] {
  if (!error || typeof error !== "object") {
    return messages;
  }

  if (Array.isArray(error)) {
    for (const item of error) {
      collectFieldMessages(item, messages);
    }

    return messages;
  }

  const node = error as Record<string, unknown>;

  if (typeof node.message === "string" && node.message.length > 0) {
    messages.push({ message: node.message });
  }

  if (
    node.types &&
    typeof node.types === "object" &&
    !Array.isArray(node.types)
  ) {
    for (const value of Object.values(node.types)) {
      if (typeof value === "string" && value.length > 0) {
        messages.push({ message: value });
      } else if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === "string" && item.length > 0) {
            messages.push({ message: item });
          }
        }
      }
    }
  }

  for (const [key, value] of Object.entries(node)) {
    if (IGNORED_ERROR_KEYS.has(key)) {
      continue;
    }
    collectFieldMessages(value, messages);
  }

  return messages;
}

/* -------------------------------------------------------------------------- */
/*                        i18n: پیام‌های پیش‌فرض Zod                          */
/* -------------------------------------------------------------------------- */

let localeInstalled = false;

function installPersianFormLocale() {
  if (localeInstalled) {
    return;
  }

  localeInstalled = true;

  const runtime = z as unknown as {
    config?: (config: unknown) => void;
    locales?: { fa?: () => unknown };
  };

  if (typeof runtime.config === "function" && runtime.locales?.fa) {
    runtime.config(runtime.locales.fa());
  }
}

installPersianFormLocale();

/* -------------------------------------------------------------------------- */
/*                      normalization: ارقام فارسی/عربی                       */
/* -------------------------------------------------------------------------- */

type FieldNormalizer = (value: string) => string;

const normalizeNumerals: FieldNormalizer = (value) =>
  digitsArToEn(digitsFaToEn(value));

function readTextChangeValue(event: unknown): string | null {
  if (typeof event === "string") {
    return event;
  }

  if (!event || typeof event !== "object" || !("target" in event)) {
    return null;
  }

  const target = (event as { target: unknown }).target as
    (HTMLInputElement & { type?: string }) | null;

  if (!target || typeof target.value !== "string") {
    return null;
  }

  if (
    target.type === "checkbox" ||
    target.type === "radio" ||
    target.type === "file"
  ) {
    return null;
  }

  return target.value;
}

function createNormalizedChangeHandler(
  onChange: (...event: unknown[]) => void,
  normalize: FieldNormalizer | false,
) {
  if (!normalize) {
    return onChange;
  }

  return (event: unknown) => {
    const raw = readTextChangeValue(event);

    if (raw === null) {
      return onChange(event);
    }

    const next = normalize(raw);

    return next === raw ? onChange(event) : onChange(next);
  };
}

/* -------------------------------------------------------------------------- */
/*                            تاریخ جلالی در اسکیما                           */
/* -------------------------------------------------------------------------- */

const JALALI_DATE_PATTERN = "yyyy/MM/dd";

function formatJalaliDate(
  date: Date | null | undefined,
  pattern: string = JALALI_DATE_PATTERN,
) {
  if (!date || !isValidDate(date)) {
    return "";
  }

  return formatWithJalali(date, pattern);
}

function parseJalaliDate(
  value: string,
  pattern: string = JALALI_DATE_PATTERN,
): Date | null {
  const parsed = parseWithJalali(
    normalizeNumerals(value.trim()),
    pattern,
    new Date(),
  );

  return isValidDate(parsed) ? parsed : null;
}

function jalaliDate(options?: { pattern?: string; message?: string }) {
  const {
    pattern = JALALI_DATE_PATTERN,
    message = "تاریخ را به شکل ۱۴۰۴/۰۵/۲۵ وارد کنید",
  } = options ?? {};

  return z
    .string()
    .transform((value) => parseJalaliDate(value, pattern))
    .refine((date): date is Date => date !== null, { message });
}

/* -------------------------------------------------------------------------- */
/*                              خطاهای سمت سرور                               */
/* -------------------------------------------------------------------------- */

type ServerErrorPayload<TFieldValues extends FieldValues> = {
  message?: string;
  fields?: Partial<Record<FieldPath<TFieldValues>, string | string[]>>;
};

function applyServerErrors<TFieldValues extends FieldValues>(
  form: { setError: UseFormSetError<TFieldValues> },
  payload: ServerErrorPayload<TFieldValues>,
) {
  if (payload.message) {
    form.setError("root", { type: "server", message: payload.message });
  }

  const fields = (payload.fields ?? {}) as Record<
    string,
    string | string[] | undefined
  >;

  for (const [name, message] of Object.entries(fields)) {
    const text: string | undefined = Array.isArray(message)
      ? message.join(" ")
      : message;

    if (!text) {
      continue;
    }

    form.setError(name as FieldPath<TFieldValues>, {
      type: "server",
      message: text,
    });
  }
}

function FormError({
  className,
  children,
  ...props
}: React.ComponentProps<"p">) {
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

/* -------------------------------------------------------------------------- */
/*                                    Form                                    */
/* -------------------------------------------------------------------------- */

function UnsavedChangesPrompt({
  active,
  message,
}: {
  active: boolean;
  message: string;
}) {
  useEffect(() => {
    if (!active) {
      return;
    }

    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message;

      return message;
    };

    window.addEventListener("beforeunload", handler);

    return () => window.removeEventListener("beforeunload", handler);
  }, [active, message]);

  return null;
}

type FormSharedProps<TSchema extends FormSchema = FormSchema> = Omit<
  React.ComponentProps<"form">,
  "onSubmit" | "children"
> & {
  onSubmit: SubmitHandler<SchemaOutput<TSchema>>;
  onInvalid?: SubmitErrorHandler<SchemaInput<TSchema>>;
  disableWhileSubmitting?: boolean;
  warnOnUnsavedChanges?: boolean | string;
  children: React.ReactNode | ((form: FormApi<TSchema>) => React.ReactNode);
};

type FormProps<TSchema extends FormSchema = FormSchema> =
  FormSharedProps<TSchema> & {
    schema?: TSchema;
    defaultValues?: DefaultValues<SchemaInput<TSchema>>;
    form?: FormApi<TSchema>;
    formOptions?: Omit<
      UseFormProps<SchemaInput<TSchema>, unknown, SchemaOutput<TSchema>>,
      "resolver" | "defaultValues"
    >;
  };

function FormContainer<TSchema extends FormSchema>({
  form,
  onSubmit,
  onInvalid,
  hasSchema = false,
  disableWhileSubmitting = true,
  warnOnUnsavedChanges = false,
  className,
  children,
  ...props
}: FormSharedProps<TSchema> & { form: FormApi<TSchema>; hasSchema?: boolean }) {
  const { isSubmitting, isDirty } = form.formState;

  const content = typeof children === "function" ? children(form) : children;

  const handleInvalid: SubmitErrorHandler<SchemaInput<TSchema>> = (
    errors,
    event,
  ) => {
    // Log validation errors in development when a Zod schema is present
    if (process.env.NODE_ENV === "development" && hasSchema) {
      console.error(
        "[SmartForm] Form submission blocked by validation errors:",
        errors,
      );
    }
    onInvalid?.(errors, event);
  };

  return (
    <FormProvider {...form}>
      <form
        noValidate
        data-slot="form"
        data-submitting={isSubmitting || null}
        onSubmit={form.handleSubmit(onSubmit, handleInvalid)}
        className={cn("w-full", className)}
        {...props}
      >
        <fieldset
          disabled={disableWhileSubmitting && isSubmitting}
          className="contents"
        >
          {content}
        </fieldset>

        {warnOnUnsavedChanges ? (
          <UnsavedChangesPrompt
            active={isDirty && !isSubmitting}
            message={
              typeof warnOnUnsavedChanges === "string"
                ? warnOnUnsavedChanges
                : "تغییرات ذخیره‌نشده دارید. از این صفحه خارج می‌شوید؟"
            }
          />
        ) : null}
      </form>
    </FormProvider>
  );
}

const noOpSchema = z.object({}).loose() as FormSchema;

function FormInner<TSchema extends FormSchema>({
  schema,
  defaultValues,
  formOptions,
  ...shared
}: Omit<FormProps<TSchema>, "form">) {
  const resolvedSchema = (schema ?? noOpSchema) as TSchema;
  const resolvedDefaultValues = (defaultValues ?? {}) as DefaultValues<
    SchemaInput<TSchema>
  >;

  const form = useForm<SchemaInput<TSchema>, unknown, SchemaOutput<TSchema>>({
    ...formOptions,
    defaultValues: resolvedDefaultValues,
    resolver: zodResolver(resolvedSchema) as unknown as Resolver<
      SchemaInput<TSchema>,
      unknown,
      SchemaOutput<TSchema>
    >,
  });

  return (
    <FormContainer<TSchema>
      form={form}
      hasSchema={Boolean(schema)}
      {...shared}
    />
  );
}

function Form<TSchema extends FormSchema>({
  form,
  schema,
  defaultValues,
  formOptions,
  ...shared
}: FormProps<TSchema>) {
  if (form) {
    return (
      <FormContainer<TSchema>
        form={form}
        hasSchema={Boolean(schema)}
        {...shared}
      />
    );
  }

  return (
    <FormInner<TSchema>
      schema={schema}
      defaultValues={defaultValues}
      formOptions={formOptions}
      {...shared}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*                                 useFormApi                                 */
/* -------------------------------------------------------------------------- */

/**
 * دسترسی تایپ‌سیف به فرم از هر جای زیر <Form>.
 *
 * @example
 * const form = useFormApi<typeof productSchema>();
 * form.setValue("name", "علی"); // تایپ‌سیف
 */
function useFormApi<
  TSchema extends FormSchema = FormSchema,
>(): FormApi<TSchema> {
  const form = useFormContext();

  if (!form) {
    throw new Error("<useFormApi> must be used inside <Form>.");
  }

  return form as unknown as FormApi<TSchema>;
}

/* -------------------------------------------------------------------------- */
/*                               field context                                */
/* -------------------------------------------------------------------------- */

type FormFieldContextValue = {
  name: string;
  controlId: string;
  descriptionId: string;
  errorId: string;
  describedBy: string | undefined;
  invalid: boolean;
  errors: FieldMessage[];
};

const FormFieldContext = createContext<FormFieldContextValue | null>(null);

function useFormField() {
  const context = useContext(FormFieldContext);

  if (!context) {
    throw new Error("useFormField must be used inside <FormField>.");
  }

  return context;
}

/* -------------------------------------------------------------------------- */
/*                                 FormField                                  */
/* -------------------------------------------------------------------------- */

type FormFieldControlProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = Omit<ControllerRenderProps<TFieldValues, TName>, "value"> & {
  value: NativeInputValue;
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

type FormFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = Omit<React.ComponentProps<typeof Field>, "children"> & {
  name: TName;
  control?: Control<TFieldValues>;
  label?: React.ReactNode;
  description?: React.ReactNode;
  /**
   * تبدیل مقدار ورودی قبل از ذخیره در فرم.
   * پیش‌فرض `false` است تا متن‌های فارسی دست‌نخورده بمانند.
   */
  normalize?: FieldNormalizer | false;
  /**
   * مقداری که وقتی `field.value === undefined` استفاده می‌شود.
   */
  emptyValue?: NativeInputValue;
  children: (props: {
    field: FormFieldControlProps<TFieldValues, TName>;
    fieldState: ControllerFieldState;
  }) => React.ReactNode;
};

function FormField<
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

/* -------------------------------------------------------------------------- */
/*                               FormFieldError                               */
/* -------------------------------------------------------------------------- */

function FormFieldError({
  children,
  ...props
}: Omit<React.ComponentProps<typeof FieldError>, "errors">) {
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

/* -------------------------------------------------------------------------- */
/*                                FormFieldSet                                */
/* -------------------------------------------------------------------------- */

function FormFieldSet({
  legend,
  description,
  className,
  children,
  ...props
}: React.ComponentProps<"fieldset"> & {
  legend?: React.ReactNode;
  description?: React.ReactNode;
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

/* -------------------------------------------------------------------------- */
/*                                 FormWatch                                  */
/* -------------------------------------------------------------------------- */

function FormWatch<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  defaultValue,
  children,
}: {
  name: TName;
  control?: Control<TFieldValues>;
  defaultValue?: FieldPathValue<TFieldValues, TName>;
  children: (
    value: FieldPathValue<TFieldValues, TName> | undefined,
  ) => React.ReactNode;
}) {
  const formContext = useFormContext<TFieldValues>();
  const resolvedControl = control ?? formContext?.control;

  if (!resolvedControl) {
    throw new Error(
      "<FormWatch> needs a `control` prop or to be rendered inside <Form>.",
    );
  }

  const watched = useWatch<TFieldValues, TName>({
    control: resolvedControl,
    name,
  });

  const value = watched === undefined ? defaultValue : watched;

  return <>{children(value)}</>;
}

/* -------------------------------------------------------------------------- */
/*                                 FormSubmit                                 */
/* -------------------------------------------------------------------------- */

type FormSubmitState = {
  isSubmitting: boolean;
  isDirty: boolean;
  isValid: boolean;
};

function FormSubmit({
  disabled,
  requireDirty = false,
  children,
  className,
  loading,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "children"> & {
  asChild?: boolean;
  requireDirty?: boolean;
  loading?: boolean;
  children: React.ReactNode | ((state: FormSubmitState) => React.ReactNode);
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

/* -------------------------------------------------------------------------- */
/*                                   exports                                  */
/* -------------------------------------------------------------------------- */

export {
  Form,
  FormError,
  FormField,
  FormFieldError,
  FormFieldSet,
  FormSubmit,
  FormWatch,
  applyServerErrors,
  formatJalaliDate,
  installPersianFormLocale,
  jalaliDate,
  normalizeNumerals,
  parseJalaliDate,
  useFormApi,
  useFormField,
};

export type {
  FieldNormalizer,
  FormApi,
  FormFieldControlProps,
  NativeInputValue,
  ServerErrorPayload,
};
export type { FormFieldProps, FormProps, FormSharedProps, FormSchema };

export { FieldGroup } from "@/core/components/ui/field";
