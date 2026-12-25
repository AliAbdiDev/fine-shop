"use client";

import { isString } from "@sindresorhus/is";

import { FormGrid } from "@/core/components/custom/layout/FormGrid";
import { FormField } from "@/core/components/custom/SmartForm";
import { ImageUpload } from "@/core/components/custom/UploadFields";
import { Input } from "@/core/components/ui/input";
import { type UserAvatarValue } from "@/core/contracts/user";
import { useRemoveAvatar } from "@/core/services/domains/profile/profile-queries";
import { useAuthSelector } from "@/core/states/auth";
import { formatPhone } from "@/core/utils/helpers";

export function ProfileFields() {
  const userInfo = useAuthSelector.useUserInfo();
  const removeAvatar = useRemoveAvatar();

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
          <Input
            {...field}
            value={field.value}
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
            type="tel"
          />
        )}
      </FormField>

      <FormField name="avatar" label="تصویر پروفایل" className="max-w-32">
        {({ field }) => (
          <ImageUpload
            value={(field.value as UserAvatarValue) ?? null}
            onChange={field.onChange}
            isDisabled={removeAvatar.isPending}
            onRemove={async () => {
              if (!hasSavedAvatar) {
                field.onChange(null);
                return;
              }

              try {
                await removeAvatar.mutateAsync();
                field.onChange(null);
              } catch {
                // Error toast is handled globally by mutationCache.
              }
            }}
          />
        )}
      </FormField>
    </FormGrid>
  );
}
