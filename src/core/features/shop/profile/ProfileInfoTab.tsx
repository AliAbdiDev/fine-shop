"use client";

import { useEffect, useRef, useState } from "react";

import { LogOut, Mail } from "lucide-react";

import { ModalDrawer } from "@/core/components/custom/modal-drawer/ModalDrawer";
import { notify } from "@/core/components/custom/notify";
import {
  OptimizedImageUpload,
  type OptimizationTone,
  type OptimizationUxFeedback,
} from "@/core/components/custom/OptimizedImageUpload";
import { PhoneInput } from "@/core/components/custom/PhoneInput";
import {
  FieldGroup,
  Form,
  FormField,
  FormSubmit,
  useFormApi,
} from "@/core/components/custom/SmartForm";
import { Button } from "@/core/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { Input } from "@/core/components/ui/input";
import { Separator } from "@/core/components/ui/separator";
import {
  type UserAvatarValue,
  userFormToUpdatePayload,
  type UserProfile,
  userProfileToForm,
  userSchema,
} from "@/core/contracts/user";
import { actionLogout } from "@/core/services/domains/auth/auth-actions";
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
  if (typeof value !== "string" || !value.trim()) return value;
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

/** Keep form defaults synchronized when userInfo updates from the backend. */
function ProfileFormSync({ userInfo }: { userInfo: UserProfile | null }) {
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

  const [lastFeedback, setLastFeedback] =
    useState<OptimizationUxFeedback | null>(null);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);

  const handleLogout = async () => {
    const res = await actionLogout();
    if (res && !res.ok) {
      notify.error(res.error.code);
    }
  };

  return (
    <div className="space-y-8">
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
              <div className="tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between flex flex-col gap-4">
                <div className="flex w-full items-center gap-4">
                  <FormField
                    name="avatar"
                    className="w-auto min-w-16 shrink-0 *:w-auto"
                  >
                    {({ field }) => (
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
                          form.resetField("avatar", { defaultValue: null });
                        }}
                        className="tablet-sm:size-20 size-16 overflow-visible rounded-full [&_img]:rounded-full [&>button[aria-label='حذف_تصویر']]:top-0 [&>button[aria-label='حذف_تصویر']]:right-0 [&>button[aria-label='حذف_تصویر']]:p-1 [&>button[aria-label='حذف_تصویر']_svg]:size-3.5 [&>div]:rounded-full [&>svg]:size-5"
                      />
                    )}
                  </FormField>

                  <div className="flex flex-col gap-1">
                    <CardTitle className="tablet-sm:text-xl text-lg">
                      {userInfo?.firstName || userInfo?.lastName
                        ? `${userInfo?.firstName ?? ""} ${userInfo?.lastName ?? ""}`.trim()
                        : "حساب کاربری خریدار"}
                    </CardTitle>
                    <CardDescription className="tablet-sm:text-sm flex items-center gap-1.5 text-xs">
                      <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {userInfo?.email || "ایمیل ثبت نشده است"}
                      </span>
                    </CardDescription>
                    {lastFeedback?.message && (
                      <p
                        className={`text-xs ${OPTIMIZATION_TONE_CLASS[lastFeedback.tone]}`}
                      >
                        {lastFeedback.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-6">
              <FieldGroup>
                {/* Personal Information Fields */}
                <div className="tablet-sm:grid-cols-2 tablet-sm:gap-6 grid grid-cols-1 gap-4">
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
                      <PhoneInput {...field} value={field.value ?? ""} />
                    )}
                  </FormField>
                </div>
              </FieldGroup>

              <CardFooter className="mt-8 flex justify-end gap-3 border-t px-0 pt-6">
                <FormSubmit className="tablet-sm:w-auto min-h-11 w-full">
                  ذخیره تغییرات
                </FormSubmit>
              </CardFooter>
            </CardContent>
          </>
        )}
      </Form>
      </Card>

      <Separator />

      <section
        className="tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between flex flex-col gap-3 px-1"
        aria-label="خروج از حساب کاربری"
      >
        <div className="space-y-1">
          <h3 className="text-foreground text-sm font-medium">
            خروج از حساب کاربری
          </h3>
          <p className="text-muted-foreground text-xs">
            با خروج از حساب، برای ثبت سفارش جدید نیاز به ورود دوباره خواهید داشت.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => setIsLogoutOpen(true)}
          className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive tablet-sm:w-auto min-h-10 w-full shrink-0"
        >
          <LogOut className="size-4" aria-hidden="true" />
          خروج از حساب
        </Button>
      </section>

      <ModalDrawer
        open={isLogoutOpen}
        onOpenChange={setIsLogoutOpen}
        size="md"
        showClose={false}
        title="خروج از حساب کاربری"
        description="آیا مطمئن هستید که می‌خواهید از حساب کاربری خود خارج شوید؟"
        confirmText="خروج از حساب"
        cancelText="انصراف"
        confirmVariant="destructive"
        onConfirm={handleLogout}
      />
    </div>
  );
}
