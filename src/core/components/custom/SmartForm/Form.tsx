"use client";

import { type ComponentProps, type ReactNode, useEffect } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import {
  FormProvider,
  useForm,
  useFormContext,
  type DefaultValues,
  type Resolver,
  type SubmitErrorHandler,
  type SubmitHandler,
  type UseFormProps,
} from "react-hook-form";
import { z } from "zod";

import {
  type FormApi,
  type FormSchema,
  type SchemaInput,
  type SchemaOutput,
} from "./types";
import { installPersianFormLocale } from "./utils";

installPersianFormLocale();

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

export type FormSharedProps<TSchema extends FormSchema = FormSchema> = Omit<
  ComponentProps<"form">,
  "onSubmit" | "children"
> & {
  onSubmit: SubmitHandler<SchemaOutput<TSchema>>;
  onInvalid?: SubmitErrorHandler<SchemaInput<TSchema>>;
  disableWhileSubmitting?: boolean;
  warnOnUnsavedChanges?: boolean | string;
  children: ReactNode | ((form: FormApi<TSchema>) => ReactNode);
};

export type FormProps<TSchema extends FormSchema = FormSchema> =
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
    // Log validation errors in development when a Zod schema is present.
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

export function Form<TSchema extends FormSchema>({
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

/**
 * Type-safe access to the enclosing form instance from anywhere inside <Form>.
 */
export function useFormApi<
  TSchema extends FormSchema = FormSchema,
>(): FormApi<TSchema> {
  const form = useFormContext();

  if (!form) {
    throw new Error("<useFormApi> must be used inside <Form>.");
  }

  return form as unknown as FormApi<TSchema>;
}
