"use client";

import { isString } from "@sindresorhus/is";

import {
  Form,
  FormField,
  FormSubmit,
} from "@/core/components/custom/SmartForm";
import { ImageUpload } from "@/core/components/custom/UploadFields";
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
import { MobileNavSubmitAction } from "@/core/features/admin/shared/mobile/MobileNavActionContext";
import {
  useRemoveAvatar,
  useUpdateProfile,
} from "@/core/services/domains/profile/profile-queries";
import { useAuthSelector } from "@/core/states/auth";
import { formatPhone } from "@/core/utils/helpers";

/**
 * Mobile-first seller profile form with read-only email display, aligned tel input,
 * full-width error messages, and 44px touch targets.
 */
export function MobileProfileView() {
  const userInfo = useAuthSelector.useUserInfo();
  const userInfoIsHydrated = useAuthSelector.useUserInfoIsHydrated();
  const updateProfile = useUpdateProfile();
  const removeAvatar = useRemoveAvatar();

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
            id="admin-mobile-profile-form"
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
                    value={(field.value as UserAvatarValue) ?? null}
                    onChange={field.onChange}
                    isDisabled={removeAvatar.isPending}
                    className="shrink-0"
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

            <MobileNavSubmitAction
              form="admin-mobile-profile-form"
              ariaLabel="ذخیره تغییرات"
            />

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
