"use client";

import { useState } from "react";

import { isString } from "@sindresorhus/is";

import { FormGrid } from "@/core/components/custom/layout/FormGrid";
import {
  OptimizedImageUpload,
  type OptimizationTone,
  type OptimizationUxFeedback,
} from "@/core/components/custom/OptimizedImageUpload";
import { PhoneInput } from "@/core/components/custom/PhoneInput";
import { FormField } from "@/core/components/custom/SmartForm";
import { Input } from "@/core/components/ui/input";
import { type UserAvatarValue } from "@/core/contracts/user";
import { useRemoveAvatar } from "@/core/services/domains/profile/profile-queries";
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

export function ProfileFields() {
  const userInfo = useAuthSelector.useUserInfo();
  const removeAvatar = useRemoveAvatar();
  const [lastFeedback, setLastFeedback] =
    useState<OptimizationUxFeedback | null>(null);

  const hasSavedAvatar = isString(userInfo?.avatar) && Boolean(userInfo.avatar);

  return (
    <FormGrid>
      <FormField name="firstName" label="نام">
        {({ field }) => (
          <Input {...field} placeholder="مثلاً علی" autoComplete="given-name" />
        )}
      </FormField>

      <FormField name="lastName" label="نام خانوادگی">
        {({ field }) => (
          <Input
            {...field}
            placeholder="مثلاً رضایی"
            autoComplete="family-name"
          />
        )}
      </FormField>

      <FormField name="phoneNumber" label="شماره تماس" normalize={formatPhone}>
        {({ field }) => (
          <PhoneInput {...field} value={field.value ?? ""} />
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
              className={AVATAR_UPLOAD_CLASS_NAME}
            />
            {lastFeedback?.message && (
              <p
                className={`text-xs ${OPTIMIZATION_TONE_CLASS[lastFeedback.tone]}`}
              >
                {lastFeedback.message}
              </p>
            )}
          </div>
        )}
      </FormField>
    </FormGrid>
  );
}
