import {
  ProfileOrdersTab,
  ProfileSubpageShell,
} from "@/core/features/shop/components/profile";

export default function ProfileOrdersPage() {
  return (
    <ProfileSubpageShell title="سفارش‌های من">
      <ProfileOrdersTab />
    </ProfileSubpageShell>
  );
}
