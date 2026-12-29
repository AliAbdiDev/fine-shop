"use client";

import { useEffect, useRef } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Search } from "lucide-react";

import { Logo } from "@/core/components/custom/Logos";
import { useCartController } from "@/core/features/shop/shared/cart-sync";
import { useSessionStatus } from "@/core/services/domains/auth/auth-queries";
import { useAuthSelector } from "@/core/states/auth";

import { ProductCommandDialog } from "./ProductCommandDialog";
import {
  type HeaderAuthState,
  type HeaderCartBadgeState,
  UserActions,
} from "./UserActions";

type HeaderVariantProps = {
  className?: string;
  authState: HeaderAuthState;
  cartBadge: HeaderCartBadgeState;
};

function useHeaderAuthState(): HeaderAuthState {
  const token = useAuthSelector.useToken();
  const tokenIsHydrated = useAuthSelector.useTokenIsHydrated();
  const userInfo = useAuthSelector.useUserInfo();
  const resetAuth = useAuthSelector.useReset();
  const tokenRef = useRef(token);
  const sessionQuery = useSessionStatus();

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    // Clear any stale client auth state after logout redirects back to the shop.
    if (
      sessionQuery.data &&
      !sessionQuery.data.isSignedIn &&
      tokenRef.current
    ) {
      resetAuth();
    }
  }, [sessionQuery.data, resetAuth]);

  if (tokenIsHydrated) {
    return {
      isLoading: false,
      isSignedIn: Boolean(token),
      isSuperuser: Boolean(userInfo?.isSuperuser),
    };
  }

  return {
    isLoading: sessionQuery.isPending,
    isSignedIn: Boolean(sessionQuery.data?.isSignedIn),
    isSuperuser: Boolean(sessionQuery.data?.isSuperuser),
  };
}

function SearchBar({ className }: { className?: string }) {
  return (
    <ProductCommandDialog
      trigger={
        <button
          type="button"
          aria-label="جستجوی محصولات"
          className={cn(
            "text-muted-foreground bg-background border-border hover:bg-accent hover:text-foreground flex h-10 w-full items-center gap-2 rounded-lg border px-3 text-sm transition-colors tablet:max-w-md",
            className,
          )}
        >
          <Search className="size-4 shrink-0" />
          <span className="truncate text-start">دنبال چه چیزی می‌گردید؟</span>
        </button>
      }
    />
  );
}

function DesktopHeader({
  className,
  authState,
  cartBadge,
}: HeaderVariantProps) {
  return (
    <header className={cn("border-border bg-card border-b", className)}>
      <div className="shop-section-space mx-auto flex items-center gap-3 pt-2 pb-0 tablet:gap-6">
        <Link href="/" className="w-fit shrink-0">
          <Logo size="lg" priority type="logo" />
        </Link>
        <div className="min-w-0 flex-1">
          <SearchBar />
        </div>
        <UserActions showText authState={authState} cartBadge={cartBadge} />
      </div>
    </header>
  );
}

function MobileHeader({
  className,
  authState,
  cartBadge,
}: HeaderVariantProps) {
  return (
    <header className={cn("border-border bg-card border-b", className)}>
      <div className="shop-section-space mx-auto flex items-center gap-3 py-3">
        <Link href="/">
          <Logo size="md" priority />
        </Link>
        <UserActions
          showText={false}
          authState={authState}
          cartBadge={cartBadge}
        />
      </div>
      <div className="px-5 pb-3">
        <SearchBar />
      </div>
    </header>
  );
}

/**
 * Owns shared session and cart badge hooks once and passes results down to
 * both desktop and mobile header variants via props.
 */
export function ResponsiveHeader() {
  const authState = useHeaderAuthState();
  const {
    headerTotalQuantity,
    isSignedIn,
    isGuestHydrated,
    isSessionLoading,
  } = useCartController();

  const cartBadge: HeaderCartBadgeState = {
    headerTotalQuantity,
    isSignedIn,
    isGuestHydrated,
    isSessionLoading,
  };

  return (
    <>
      <DesktopHeader
        className="max-tablet:hidden"
        authState={authState}
        cartBadge={cartBadge}
      />
      <MobileHeader
        className="tablet:hidden"
        authState={authState}
        cartBadge={cartBadge}
      />
    </>
  );
}
