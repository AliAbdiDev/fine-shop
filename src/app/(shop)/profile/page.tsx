"use client";

import Link from "next/link";

import { ArrowLeft, MapPin, ShoppingBag, User as UserIcon } from "lucide-react";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/core/components/ui/avatar";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/core/components/ui/card";
import { Skeleton } from "@/core/components/ui/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/core/components/ui/tabs";
import { BREAKPOINTS } from "@/core/constants/breakpoints";
import { ROUTES } from "@/core/constants/misc";
import {
  ProfileAddressesTab,
  ProfileInfoTab,
  ProfileOrdersTab,
  resolveAvatarUrl,
} from "@/core/features/shop/profile";
import { useIsMobile } from "@/core/hooks/use-mobile";
import { useAuthSelector } from "@/core/states/auth";
import { type User } from "@/core/types/entities.types";

const MOBILE_PROFILE_LINKS = [
  {
    href: ROUTES.PROFILE_ADDRESSES,
    label: "آدرس‌ها",
    icon: MapPin,
  },
  {
    href: ROUTES.PROFILE_ORDERS,
    label: "سفارش‌ها",
    icon: ShoppingBag,
  },
] as const;

/**
 * Skeleton placeholder displayed while authentication, user info, and viewport breakpoint hydrate.
 */
function ProfileSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 tablet-sm:py-8"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="در حال بارگذاری اطلاعات حساب کاربری"
    >
      <span className="sr-only">در حال بارگذاری اطلاعات پروفایل...</span>

      {/* Tabs list skeleton */}
      <div className="flex gap-2">
        <Skeleton className="h-10 w-32 rounded-2xl" />
        <Skeleton className="h-10 w-28 rounded-2xl" />
        <Skeleton className="h-10 w-44 rounded-2xl" />
      </div>

      {/* Main card skeleton */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-6">
          <div className="flex items-center gap-4">
            <Skeleton className="size-16 rounded-full tablet-sm:size-20" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-56" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-6 tablet-sm:grid-cols-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
        <CardFooter className="pt-4">
          <Skeleton className="h-10 w-32" />
        </CardFooter>
      </Card>
    </div>
  );
}

/**
 * Mobile profile overview rendered exclusively below the `sm` (640px) breakpoint.
 */
function MobileProfileMenu({ userInfo }: { userInfo: Partial<User> | null }) {
  const fullName =
    `${userInfo?.firstName ?? ""} ${userInfo?.lastName ?? ""}`.trim() ||
    "حساب کاربری خریدار";
  const email = userInfo?.email || "ایمیل ثبت نشده است";
  const avatarUrl = resolveAvatarUrl(userInfo?.avatar);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 py-4">
      <h1 className="sr-only">پروفایل کاربری و تنظیمات حساب</h1>

      <Link
        href={ROUTES.PROFILE_INFO}
        aria-label={`ویرایش اطلاعات پروفایل، ${fullName}`}
        className="focus-visible:ring-ring block w-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      >
        <article className="border-border bg-card hover:bg-accent/40 relative flex w-full flex-col items-center gap-2 rounded-2xl border px-4 py-6 text-center shadow-xs transition-colors">
          <ArrowLeft
            className="text-muted-foreground absolute top-4 left-4 size-5"
            aria-hidden="true"
          />

          <Avatar className="border-border size-20 border">
            <AvatarImage src={avatarUrl} alt={fullName} />
            <AvatarFallback className="bg-primary/10 text-primary">
              <UserIcon className="size-9" aria-hidden="true" />
            </AvatarFallback>
          </Avatar>

          <h2 className="font-vazir-bold text-foreground text-base text-balance wrap-break-word">
            {fullName}
          </h2>

          <p className="text-muted-foreground max-w-full text-sm break-all">
            {email}
          </p>
        </article>
      </Link>

      <nav aria-label="بخش‌های حساب کاربری">
        <ul className="flex flex-col gap-3">
          {MOBILE_PROFILE_LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="border-border bg-card hover:bg-accent/40 focus-visible:ring-ring flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className="text-muted-foreground size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                <ArrowLeft
                  className="text-muted-foreground size-4 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/**
 * Buyer Profile Page:
 * - Mobile (< 640px / `sm`): renders lightweight profile overview card + navigation links.
 * - Desktop (>= 640px / `tablet-sm` and up): renders the 3-tab interface.
 */
export default function BuyerProfilePage() {
  const tokenIsHydrated = useAuthSelector.useTokenIsHydrated();
  const userInfoIsHydrated = useAuthSelector.useUserInfoIsHydrated();
  const userInfo = useAuthSelector.useUserInfo();
  const isMobile = useIsMobile(BREAKPOINTS["tablet-sm"]);

  if (!tokenIsHydrated || !userInfoIsHydrated || isMobile === undefined) {
    return <ProfileSkeleton />;
  }

  if (isMobile) return <MobileProfileMenu userInfo={userInfo} />;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-3 py-4 tablet-sm:px-6 tablet-sm:py-6">
      {/* Hidden top-level heading for screen reader navigation hierarchy */}
      <h1 className="sr-only">پروفایل کاربری و تنظیمات حساب</h1>

      <Tabs
        defaultValue="info"
        className="flex w-full flex-col gap-6"
        aria-label="بخش‌های پروفایل کاربر"
      >
        {/* Scrollable tab bar */}
        <div className="w-full scrollbar-none overflow-x-auto pb-1 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <TabsList aria-label="انتخاب تب پروفایل" className="max-w-full">
            <TabsTrigger
              value="info"
              id="profile-tab-info"
              aria-controls="profile-panel-info"
            >
              <UserIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>اطلاعات پروفایل</span>
            </TabsTrigger>

            <TabsTrigger
              value="addresses"
              id="profile-tab-addresses"
              aria-controls="profile-panel-addresses"
            >
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              <span>آدرس‌ها</span>
            </TabsTrigger>

            <TabsTrigger
              value="orders"
              id="profile-tab-orders"
              aria-controls="profile-panel-orders"
            >
              <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
              <span>سفارش‌ها</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Profile Information */}
        <TabsContent
          value="info"
          id="profile-panel-info"
          aria-labelledby="profile-tab-info"
          className="focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          <ProfileInfoTab />
        </TabsContent>

        {/* Tab 2: Saved Shipping Addresses */}
        <TabsContent
          value="addresses"
          id="profile-panel-addresses"
          aria-labelledby="profile-tab-addresses"
          className="focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          <ProfileAddressesTab />
        </TabsContent>

        {/* Tab 3: Orders and Payment History */}
        <TabsContent
          value="orders"
          id="profile-panel-orders"
          aria-labelledby="profile-tab-orders"
          className="focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          <ProfileOrdersTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
