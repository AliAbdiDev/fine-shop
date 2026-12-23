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
import { notify } from "@/core/components/custom/notify";
import { Form, FormSubmit } from "@/core/components/custom/SmartForm";
import { MobileProfileView } from "@/core/features/admin/profile/MobileProfileView";
import { ProfileFields } from "@/core/features/admin/profile/ProfileFields";
import { PanelLoadingSkeleton } from "@/core/features/admin/shared/PanelLoadingSkeleton";
import { updateProfile } from "@/core/services/domains/profile/profile-actions";
import { useAuthSelector } from "@/core/states/auth";
import { formatPhone, toFormData } from "@/core/utils/helpers";
import { userSchema, type UserTypeSchema } from "@/core/validation-schema/user";

function DesktopProfileView() {
  const defaultValues = useAuthSelector.useUserInfo();
  const setProf = useAuthSelector.useSetUserInfo();
  const userInfoIsHydrated = useAuthSelector.useUserInfoIsHydrated();

  async function handleSubmit(values: UserTypeSchema) {
    const formData = toFormData(values, { fileKeys: ["avatar"] });
    const r = await updateProfile({ data: formData });

    if (r?.ok) {
      if (r.data) setProf(r.data);
      notify.success();
    } else notify.error(r?.error.code);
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
          defaultValues={{
            ...defaultValues,
            firstName: defaultValues?.firstName ?? "",
            lastName: defaultValues?.lastName ?? "",
            phoneNumber: formatPhone(defaultValues?.phoneNumber),
          }}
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
