"use client";

import { type ReactNode } from "react";

import {
  useFormContext,
  useWatch,
  type Control,
  type FieldPath,
  type FieldPathValue,
  type FieldValues,
} from "react-hook-form";

export function FormWatch<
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
  ) => ReactNode;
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
