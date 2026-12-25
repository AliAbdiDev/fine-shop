"use client";

import { usePathname } from "next/navigation";

import {
  Page,
  PageContent,
  PageDescription,
  PageFooter,
  PageHeader,
  PageHeading,
  PageTitle,
} from "@/core/components/custom/layout/Page";
import { ResponsiveSwitch } from "@/core/components/custom/layout/ResponsiveSwitch";
import { Form, FormSubmit } from "@/core/components/custom/SmartForm";
import {
  type UserFormValues,
  userFormToUpdatePayload,
  userProfileToForm,
  userSchema,
} from "@/core/contracts/user";
import { MobileProfileView } from "@/core/features/admin/profile/MobileProfileView";
import { ProfileFields } from "@/core/features/admin/profile/ProfileFields";
import { PanelLoadingSkeleton } from "@/core/features/admin/shared/PanelLoadingSkeleton";
import { useUpdateProfile } from "@/core/services/domains/profile/profile-queries";
import { useAuthSelector } from "@/core/states/auth";

function DesktopProfileView() {
  const defaultValues = useAuthSelector.useUserInfo();
  const userInfoIsHydrated = useAuthSelector.useUserInfoIsHydrated();
  const updateProfile = useUpdateProfile();

  async function handleSubmit(values: UserFormValues) {
    const formData = userFormToUpdatePayload(values);
    try {
      await updateProfile.mutateAsync(formData);
    } catch {
      // Error toast is handled globally by mutationCache.
    }
  }

  return (
    <Page isLoading={!userInfoIsHydrated}>
      <PageHeader goBack>
        <PageHeading>
          <PageTitle>پروفایل من</PageTitle>
          <PageDescription>
            نام، نام خانوادگی، شماره تماس و تصویر پروفایل خود را ویرایش کنید.{" "}
            <br />
            {defaultValues?.email}
          </PageDescription>
        </PageHeading>
      </PageHeader>

      <PageContent>
        <Form
          key={usePathname()}
          schema={userSchema}
          onSubmit={handleSubmit}
          defaultValues={userProfileToForm(defaultValues)}
        >
          <ProfileFields />
          <PageFooter>
            <FormSubmit>ذخیره تغییرات</FormSubmit>
          </PageFooter>
        </Form>
      </PageContent>
    </Page>
  );
}

export default function ProfilePage() {
  return (
    <ResponsiveSwitch
      mobile={<MobileProfileView />}
      desktop={<DesktopProfileView />}
      fallback={<PanelLoadingSkeleton mobileCount={2} />}
    />
  );
}
