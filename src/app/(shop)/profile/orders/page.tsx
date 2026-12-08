import {
  ProfileOrdersTab,
  ProfileSubpageShell,
} from "@/core/features/shop/profile";

export default function ProfileOrdersPage() {
  return (
    <ProfileSubpageShell title="سفارش‌های من">
      <ProfileOrdersTab />
    </ProfileSubpageShell>
  );
}
