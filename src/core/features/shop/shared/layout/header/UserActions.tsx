"use client";

import { type ComponentProps } from "react";

import { type Route } from "next";

import Link from "next/link";

import { Menu, ShoppingBag, User2 } from "lucide-react";

import { Badge } from "@/core/components/ui/badge";
import { Button, ButtonLink } from "@/core/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/core/components/ui/popover";
import { ROUTES } from "@/core/constants/misc";
import { type UserResponse } from "@/core/contracts/user";
import { useIsMobile } from "@/core/hooks/use-mobile";
import { toPersianNum } from "@/core/utils/helpers";

export type HeaderAuthState = {
  isLoading: boolean;
  isSignedIn: boolean;
  isSuperuser: boolean;
};

export type HeaderCartBadgeState = {
  headerTotalQuantity: number;
  isSignedIn: boolean;
  isGuestHydrated: boolean;
  isSessionLoading: boolean;
};

export type UserActionsProps = {
  showText?: boolean;
  authState: HeaderAuthState;
  cartBadge: HeaderCartBadgeState;
};

function CartBadge({
  headerTotalQuantity,
  isSignedIn,
  isGuestHydrated,
  isSessionLoading,
}: HeaderCartBadgeState) {
  if (!isSignedIn && !isGuestHydrated) {
    return null;
  }

  if (isSessionLoading && headerTotalQuantity <= 0) {
    return null;
  }

  if (headerTotalQuantity <= 0) {
    return null;
  }

  return (
    <Badge
      variant="default"
      className="font-vazir-bold h-4.5 min-w-4.5 shrink-0 justify-center rounded-full px-1 text-[10px] leading-none tabular-nums"
    >
      {toPersianNum(headerTotalQuantity)}
    </Badge>
  );
}

const routeDetection = ({
  isSignedIn,
  isSuperuser,
}: Pick<UserResponse, "isSuperuser"> & { isSignedIn: boolean }) => {
  if (!isSignedIn) return ROUTES.SIGNIN;
  if (!isSuperuser) {
    return ROUTES.PROFILE;
  } else {
    return ROUTES.PROFILE_INFO;
  }
};
/* ─────────────────────────────────────────────
   Desktop: inline actions
   ───────────────────────────────────────────── */
function DesktopActions({
  showText,
  authState,
  cartBadge,
}: {
  showText: boolean;
  authState: HeaderAuthState;
  cartBadge: HeaderCartBadgeState;
}) {
  const { isLoading, isSignedIn, isSuperuser } = authState;

  return (
    <div className="mr-auto flex items-center gap-1 tablet:gap-3">
      <ButtonLink
        variant="ghost"
        size={isSignedIn ? "icon" : "default"}
        aria-label={isSignedIn ? "حساب کاربری" : "ورود / ثبت‌نام"}
        href={routeDetection({
          isSuperuser,
          isSignedIn,
        })}
        loading={isLoading}
        loadingType="skeleton"
      >
        {isSignedIn ? (
          <User2 className="h-5 w-5" aria-hidden />
        ) : (
          <>
            <User2 className="h-5 w-5" aria-hidden />
            {showText && (
              <span className="text-[13px] max-tablet:hidden">ورود / ثبت‌نام</span>
            )}
          </>
        )}
      </ButtonLink>

      <Button
        variant="ghost"
        className="h-auto gap-1.5 px-2 py-1.5"
        aria-label="سبد خرید"
        render={<Link href={ROUTES.CART as Route} prefetch />}
        nativeButton={false}
      >
        <ShoppingBag className="h-5 w-5" aria-hidden />
        {showText && (
          <span className="hidden text-[13px] tablet:inline">سبد خرید</span>
        )}
        <CartBadge {...cartBadge} />
      </Button>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Mobile: hamburger + dropdown
   ───────────────────────────────────────────── */

function MenuTrigger(props: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="mr-auto h-9 w-9"
      aria-label="منو"
      {...props}
    >
      <Menu className="h-5 w-5" aria-hidden />
    </Button>
  );
}

function MobileMenu({
  authState,
  cartBadge,
}: {
  authState: HeaderAuthState;
  cartBadge: HeaderCartBadgeState;
}) {
  const { isLoading, isSignedIn } = authState;

  return (
    <Popover>
      <PopoverTrigger render={<MenuTrigger />} />
      <PopoverContent align="end" sideOffset={8} className="w-60 p-2">
        <ul className="flex flex-col">
          <li>
            <Link
              href={(isSignedIn ? ROUTES.PROFILE : ROUTES.SIGNIN) as Route}
              prefetch
              className="hover:bg-muted hover:text-foreground flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] transition-colors"
            >
              <User2 className="h-4 w-4 shrink-0" aria-hidden />
              <span>
                {isLoading
                  ? "..."
                  : isSignedIn
                    ? "حساب کاربری"
                    : "ورود / ثبت‌نام"}
              </span>
            </Link>
          </li>

          <li>
            <Link
              href={ROUTES.CART as Route}
              className="hover:bg-muted hover:text-foreground flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] transition-colors"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1">سبد خرید</span>
              <CartBadge {...cartBadge} />
            </Link>
          </li>
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/* ─────────────────────────────────────────────
   Public API — picks one based on viewport
   ───────────────────────────────────────────── */

export function UserActions({
  showText = true,
  authState,
  cartBadge,
}: UserActionsProps) {
  const isMobile = useIsMobile();

  if (isMobile === undefined) {
    return (
      <div
        aria-hidden
        className={
          showText
            ? "h-9 w-32 animate-pulse rounded-lg bg-current/5"
            : "h-9 w-9 animate-pulse rounded-lg bg-current/5"
        }
      />
    );
  }

  return isMobile ? (
    <MobileMenu authState={authState} cartBadge={cartBadge} />
  ) : (
    <DesktopActions
      showText={showText}
      authState={authState}
      cartBadge={cartBadge}
    />
  );
}
