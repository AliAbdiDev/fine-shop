"use client";

import { useState } from "react";

import { isString } from "@sindresorhus/is";

import {
  OptimizedImageUpload,
  type OptimizationTone,
  type OptimizationUxFeedback,
} from "@/core/components/custom/OptimizedImageUpload";
import { PhoneInput } from "@/core/components/custom/PhoneInput";
import {
  Form,
  FormField,
  FormSubmit,
} from "@/core/components/custom/SmartForm";
import { Card, CardContent } from "@/core/components/ui/card";
import { Field, FieldLabel } from "@/core/components/ui/field";
import { Input } from "@/core/components/ui/input";
import {
  type UserAvatarValue,
  type UserFormValues,
  userFormToUpdatePayload,
  userProfileToForm,
  userSchema,
} from "@/core/contracts/user";
import { MobileListSkeleton } from "@/core/features/admin/shared/mobile/MobileListSkeleton";
import {
  useRemoveAvatar,
  useUpdateProfile,
} from "@/core/services/domains/profile/profile-queries";
import { useAuthSelector } from "@/core/states/auth";
import { formatPhone } from "@/core/utils/helpers";

const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
  /\/$/,
  "",
);

function withApiBaseUrl(value: UserAvatarValue | null): UserAvatarValue | null {
  if (!isString(value) || !value.trim()) return value;
  if (/^(https?:|blob:|data:)/i.test(value)) return value;
  if (!API_BASE_URL) return value;
  return `${API_BASE_URL}${value.startsWith("/") ? "" : "/"}${value}`;
}

const OPTIMIZATION_TONE_CLASS: Record<OptimizationTone, string> = {
  neutral: "text-muted-foreground",
  info: "text-muted-foreground",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
};

const AVATAR_UPLOAD_CLASS_NAME =
  "tablet-sm:size-20 size-16 overflow-visible rounded-full [&_img]:rounded-full [&>button[aria-label='حذف_تصویر']]:top-0 [&>button[aria-label='حذف_تصویر']]:right-0 [&>button[aria-label='حذف_تصویر']]:p-1 [&>button[aria-label='حذف_تصویر']_svg]:size-3.5 [&>div]:rounded-full [&>svg]:size-5";

/**
 * Mobile-first seller profile form with read-only email display, aligned tel input,
 * full-width error messages, and 44px touch targets.
 */
export function MobileProfileView() {
  const userInfo = useAuthSelector.useUserInfo();
  const userInfoIsHydrated = useAuthSelector.useUserInfoIsHydrated();
  const updateProfile = useUpdateProfile();
  const removeAvatar = useRemoveAvatar();
  const [lastFeedback, setLastFeedback] =
    useState<OptimizationUxFeedback | null>(null);

  const hasSavedAvatar = isString(userInfo?.avatar) && Boolean(userInfo.avatar);

  if (!userInfoIsHydrated) {
    return <MobileListSkeleton count={2} />;
  }

  async function handleSubmit(values: UserFormValues) {
    const formData = userFormToUpdatePayload(values);
    try {
      await updateProfile.mutateAsync(formData);
    } catch {
      // Error toast is handled globally by mutationCache.
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-vazir-bold text-foreground text-base">
          پروفایل من
        </h1>
        <p className="text-muted-foreground text-xs">
          نام، نام خانوادگی، شماره تماس و تصویر پروفایل خود را ویرایش کنید.
        </p>
      </div>

      <Card className="rounded-2xl shadow-xs">
        <CardContent className="p-4">
          <Form
            schema={userSchema}
            warnOnUnsavedChanges
            onSubmit={handleSubmit}
            defaultValues={userProfileToForm(userInfo)}
            className="flex flex-col gap-5"
          >
            <Field>
              <FieldLabel htmlFor="seller-profile-email">
                ایمیل حساب کاربری
              </FieldLabel>
              <Input
                id="seller-profile-email"
                value={userInfo?.email ?? ""}
                readOnly
                disabled
                dir="ltr"
                className="bg-muted/60 min-h-11 text-right"
              />
            </Field>

            <FormField name="firstName" label="نام">
              {({ field }) => (
                <Input
                  {...field}
                  placeholder="مثلاً علی"
                  autoComplete="given-name"
                  className="min-h-11"
                />
              )}
            </FormField>

            <FormField name="lastName" label="نام خانوادگی">
              {({ field }) => (
                <Input
                  {...field}
                  placeholder="مثلاً رضایی"
                  autoComplete="family-name"
                  className="min-h-11"
                />
              )}
            </FormField>

            <FormField
              name="phoneNumber"
              label="شماره تماس"
              normalize={formatPhone}
            >
              {({ field }) => (
                <PhoneInput
                  {...field}
                  value={field.value ?? ""}
                  className="min-h-11"
                />
              )}
            </FormField>

            <FormField name="avatar" label="تصویر پروفایل">
              {({ field }) => (
                <div className="flex items-center gap-4">
                  <OptimizedImageUpload
                    value={withApiBaseUrl(
                      (field.value as UserAvatarValue | null) ?? null,
                    )}
                    onChange={field.onChange}
                    preset="avatar"
                    maxSize={MAX_AVATAR_SIZE_BYTES}
                    isDisabled={removeAvatar.isPending}
                    onOptimizationFeedback={setLastFeedback}
                    onRemoveFeedback={() => setLastFeedback(null)}
                    className={AVATAR_UPLOAD_CLASS_NAME}
                    onRemove={() => {
                      if (!hasSavedAvatar) {
                        field.onChange(null);
                        return;
                      }

                      void removeAvatar
                        .mutateAsync()
                        .then(() => {
                          field.onChange(null);
                        })
                        .catch(() => {
                          // Error toast is handled globally by mutationCache.
                        });
                    }}
                  />
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="text-foreground font-medium">
                      تغییر تصویر پروفایل
                    </span>
                    <span className="text-muted-foreground">
                      برای انتخاب یا تعویض عکس روی کادر کنار ضربه بزنید.
                    </span>
                    {lastFeedback?.message && (
                      <p
                        className={`text-xs ${OPTIMIZATION_TONE_CLASS[lastFeedback.tone]}`}
                      >
                        {lastFeedback.message}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </FormField>

            <div className="pt-2">
              <FormSubmit className="min-h-11 w-full">
                ذخیره تغییرات
              </FormSubmit>
            </div>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
