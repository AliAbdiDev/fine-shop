"use client";

import { useEffect, useRef } from "react";

import { Mail, Phone } from "lucide-react";

import {
  FieldGroup,
  Form,
  FormField,
  FormSubmit,
  useFormApi,
} from "@/core/components/custom/SmartForm";
import { ImageUpload } from "@/core/components/custom/UploadFields";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { Input } from "@/core/components/ui/input";
import {
  resolveAvatarUrl,
  type UserAvatarValue,
  userFormToUpdatePayload,
  type UserProfile,
  userProfileToForm,
  userSchema,
} from "@/core/contracts/user";
import {
  useRemoveAvatar,
  useUpdateProfile,
} from "@/core/services/domains/profile/profile-queries";
import { useAuthSelector } from "@/core/states/auth";
import { formatPhone } from "@/core/utils/helpers";

/** Keep form defaults synchronized when userInfo updates from the backend. */
function ProfileFormSync({
  userInfo,
}: {
  userInfo: UserProfile | null;
}) {
  const form = useFormApi<typeof userSchema>();
  const prevUserRef = useRef(userInfo);

  useEffect(() => {
    if (!userInfo || prevUserRef.current === userInfo) return;
    prevUserRef.current = userInfo;

    form.reset(userProfileToForm(userInfo));
  }, [userInfo, form]);

  return null;
}

/**
 * Profile information tab displaying user avatar upload field, details, and personal info edit form.
 * Optimized with accessible labels, landmarks, and touch targets.
 */
export function ProfileInfoTab() {
  const userInfo = useAuthSelector.useUserInfo();
  const updateProfile = useUpdateProfile({
    successMessage: "اطلاعات پروفایل با موفقیت ذخیره شد",
  });
  const removeAvatar = useRemoveAvatar();

  const existingAvatarUrl = resolveAvatarUrl(userInfo?.avatar);

  // Delete saved avatar on the server when user removes it from ImageUpload
  const handleRemoveAvatar = async (): Promise<boolean> => {
    if (!existingAvatarUrl) return true;

    try {
      await removeAvatar.mutateAsync();
      return true;
    } catch {
      return false;
    }
  };

  return (
    <Card
      className="border-border bg-card shadow-sm"
      role="region"
      aria-label="اطلاعات حساب کاربری"
    >
      <Form
        schema={userSchema}
        defaultValues={userProfileToForm(userInfo)}
        onSubmit={async (values) => {
          const formData = userFormToUpdatePayload(values);
          try {
            await updateProfile.mutateAsync(formData);
          } catch {
            // Error toast is handled globally by mutationCache.
          }
        }}
      >
        {(form) => (
          <>
            <ProfileFormSync userInfo={userInfo} />

            <CardHeader className="border-b pb-6">
              <div className="flex flex-col gap-4 tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between">
                <div className="flex w-full items-center gap-4">
                  <FormField
                    name="avatar"
                    className="w-auto min-w-16 shrink-0 *:w-auto"
                  >
                    {({ field }) => (
                      <ImageUpload
                        value={(field.value as UserAvatarValue | null) ?? null}
                        onChange={field.onChange}
                        maxSize={5 * 1024 * 1024}
                        isDisabled={removeAvatar.isPending}
                        onRemove={() => {
                          void handleRemoveAvatar().then((removed) => {
                            if (removed) {
                              form.resetField("avatar", { defaultValue: null });
                            } else {
                              form.setValue(
                                "avatar",
                                existingAvatarUrl ?? null,
                              );
                            }
                          });
                        }}
                        className="size-16 overflow-visible rounded-full tablet-sm:size-20 [&_img]:rounded-full [&>button[aria-label='حذف_تصویر']]:top-0 [&>button[aria-label='حذف_تصویر']]:right-0 [&>button[aria-label='حذف_تصویر']]:p-1 [&>button[aria-label='حذف_تصویر']_svg]:size-3.5 [&>div]:rounded-full [&>svg]:size-5"
                      />
                    )}
                  </FormField>

                  <div className="flex flex-col gap-1">
                    <CardTitle className="text-lg tablet-sm:text-xl">
                      {userInfo?.firstName || userInfo?.lastName
                        ? `${userInfo?.firstName ?? ""} ${userInfo?.lastName ?? ""}`.trim()
                        : "حساب کاربری خریدار"}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-1.5 text-xs tablet-sm:text-sm">
                      <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {userInfo?.email || "ایمیل ثبت نشده است"}
                      </span>
                    </CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-6">
              <FieldGroup>
                {/* Personal Information Fields */}
                <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2 tablet-sm:gap-6">
                  <FormField name="firstName" label="نام">
                    {({ field }) => (
                      <Input
                        {...field}
                        placeholder="نام خود را وارد کنید"
                        autoComplete="given-name"
                        aria-label="نام کوچک"
                      />
                    )}
                  </FormField>

                  <FormField name="lastName" label="نام خانوادگی">
                    {({ field }) => (
                      <Input
                        {...field}
                        placeholder="نام خانوادگی خود را وارد کنید"
                        autoComplete="family-name"
                        aria-label="نام خانوادگی"
                      />
                    )}
                  </FormField>

                  <FormField
                    name="phoneNumber"
                    label="شماره تماس"
                    normalize={formatPhone}
                  >
                    {({ field }) => (
                      <div className="relative">
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                          type="tel"
                          dir="ltr"
                          className="pl-9 text-right"
                          autoComplete="tel"
                          aria-label="شماره تماس تلفن همراه"
                        />
                        <Phone
                          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </FormField>
                </div>
              </FieldGroup>

              <CardFooter className="mt-8 flex justify-end gap-3 border-t px-0 pt-6">
                <FormSubmit className="min-h-11 w-full tablet-sm:w-auto">
                  ذخیره تغییرات
                </FormSubmit>
              </CardFooter>
            </CardContent>
          </>
        )}
      </Form>
    </Card>
  );
}
