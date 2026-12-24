"use client";

import { ArrowRight } from "lucide-react";

import { ButtonLink } from "@/core/components/ui/button";
import { Card, CardContent, CardHeader } from "@/core/components/ui/card";
import { Skeleton } from "@/core/components/ui/skeleton";
import { ROUTES } from "@/core/constants/misc";
import { useAuthSelector } from "@/core/states/auth";

type ProfileSubpageShellProps = {
  title: string;
  children: React.ReactNode;
};

/**
 * Shared layout shell for mobile-linked profile subpages (/profile/info, /profile/addresses, /profile/orders).
 */
export function ProfileSubpageShell({
  title,
  children,
}: ProfileSubpageShellProps) {
  const tokenIsHydrated = useAuthSelector.useTokenIsHydrated();
  const userInfoIsHydrated = useAuthSelector.useUserInfoIsHydrated();

  if (!tokenIsHydrated || !userInfoIsHydrated) {
    return (
      <div
        className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 py-4 tablet-sm:px-6 tablet-sm:py-6"
        role="status"
        aria-busy="true"
        aria-label="در حال بارگذاری اطلاعات"
      >
        <Skeleton className="h-10 w-40 rounded-xl" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-44" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 py-4 tablet-sm:px-6 tablet-sm:py-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink
            href={ROUTES.PROFILE}
            aria-label="بازگشت به پروفایل"
            className={"shrink-0"}
            variant={"secondary"}
          >
            <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
          <h1 className="font-vazir-bold text-foreground text-base text-balance tablet-sm:text-lg">
            {title}
          </h1>
        </div>
      </header>

      {children}
    </div>
  );
}
