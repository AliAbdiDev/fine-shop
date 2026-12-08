"use client";

import { useState } from "react";

import { isString } from "@sindresorhus/is";

import { FormGrid } from "@/core/components/custom/layout/FormGrid";
import { notify } from "@/core/components/custom/notify";
import { FormField } from "@/core/components/custom/SmartForm";
import { ImageUpload } from "@/core/components/custom/UploadFields";
import { Input } from "@/core/components/ui/input";
import { removeAvatar } from "@/core/services/domains/profile/profile-actions";
import { useAuthSelector } from "@/core/states/auth";
import { type User } from "@/core/types/entities.types";
import { formatPhone } from "@/core/utils/helpers";

export function ProfileFields() {
  const userInfo = useAuthSelector.useUserInfo();
  const setUserInfo = useAuthSelector.useSetUserInfo();
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);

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
            value={(field.value as User["avatar"]) ?? null}
            onChange={field.onChange}
            isDisabled={isRemovingAvatar}
            onRemove={async () => {
              if (!hasSavedAvatar) {
                field.onChange(null);
                return;
              }

              setIsRemovingAvatar(true);
              try {
                const res = await removeAvatar();
                if (res?.ok) {
                  if (userInfo) setUserInfo({ ...userInfo, avatar: undefined });
                  field.onChange(null);
                  notify.success("تصویر پروفایل با موفقیت حذف شد");
                } else {
                  notify.error(res?.error);
                }
              } finally {
                setIsRemovingAvatar(false);
              }
            }}
          />
        )}
      </FormField>
    </FormGrid>
  );
}
