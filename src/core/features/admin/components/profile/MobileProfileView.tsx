"use client";

import { useState } from "react";

import { isString } from "@sindresorhus/is";

import { notify } from "@/core/components/custom/notify";
import {
  Form,
  FormField,
  FormSubmit,
} from "@/core/components/custom/SmartForm";
import { ImageUpload } from "@/core/components/custom/UploadFields";
import { Card, CardContent } from "@/core/components/ui/card";
import { Field, FieldLabel } from "@/core/components/ui/field";
import { Input } from "@/core/components/ui/input";
import { MobileListSkeleton } from "@/core/features/admin/components/mobile/MobileListSkeleton";
import {
  removeAvatar,
  updateProfile,
} from "@/core/services/domains/profile/profile-actions";
import { useAuthSelector } from "@/core/states/auth";
import { type User } from "@/core/types/entities.types";
import { formatPhone, toFormData } from "@/core/utils/helpers";
import {
  userSchema,
  type UserTypeSchema,
} from "@/core/validation-schema/user";

/**
 * Mobile-first seller profile form with read-only email display, aligned tel input,
 * full-width error messages, and 44px touch targets.
 */
export function MobileProfileView() {
  const userInfo = useAuthSelector.useUserInfo();
  const setProf = useAuthSelector.useSetUserInfo();
  const userInfoIsHydrated = useAuthSelector.useUserInfoIsHydrated();
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);

  const hasSavedAvatar = isString(userInfo?.avatar) && Boolean(userInfo.avatar);

  if (!userInfoIsHydrated) {
    return <MobileListSkeleton count={2} />;
  }

  async function handleSubmit(values: UserTypeSchema) {
    const formData = toFormData(values, { fileKeys: ["avatar"] });
    const res = await updateProfile({ data: formData });

    if (res?.ok) {
      if (res.data) setProf(res.data);
      notify.success();
    } else {
      notify.error(res?.error.code);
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
            defaultValues={{
              ...userInfo,
              firstName: userInfo?.firstName ?? "",
              lastName: userInfo?.lastName ?? "",
              phoneNumber: formatPhone(userInfo?.phoneNumber),
            }}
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
                <Input
                  {...field}
                  value={field.value}
                  placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                  type="tel"
                  className="min-h-11 text-right"
                />
              )}
            </FormField>

            <FormField name="avatar" label="تصویر پروفایل">
              {({ field }) => (
                <div className="flex items-center gap-4">
                  <ImageUpload
                    value={(field.value as User["avatar"]) ?? null}
                    onChange={field.onChange}
                    isDisabled={isRemovingAvatar}
                    className="shrink-0"
                    onRemove={async () => {
                      if (!hasSavedAvatar) {
                        field.onChange(null);
                        return;
                      }

                      setIsRemovingAvatar(true);
                      try {
                        const res = await removeAvatar();
                        if (res?.ok) {
                          if (userInfo) {
                            setProf({ ...userInfo, avatar: undefined });
                          }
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
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="text-foreground font-medium">
                      تغییر تصویر پروفایل
                    </span>
                    <span className="text-muted-foreground">
                      برای انتخاب یا تعویض عکس روی کادر کنار ضربه بزنید.
                    </span>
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
