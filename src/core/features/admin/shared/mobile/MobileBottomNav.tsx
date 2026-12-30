"use client";

import { useState } from "react";

import { type Route } from "next";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "cn";
import {
  MenuIcon,
  PackageIcon,
  PackagePlusIcon,
  StoreIcon,
  UserRoundIcon,
  UsersIcon,
} from "lucide-react";

import { DrawerDialog } from "@/core/components/custom/modal-drawer/DrawerDialog";
import { ROUTES } from "@/core/constants/misc";
import { useSpringIndicator } from "@/core/hooks/useSpringIndicator";

import { useSetMobileNavActionSlot } from "./MobileNavActionContext";

type NavItem = {
  href: Route;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
};

const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    href: ROUTES.PRODUCTS,
    icon: PackageIcon,
    matchExact: true,
  },
  {
    href: ROUTES.USERS,
    icon: UsersIcon,
  },
  {
    href: ROUTES.PANEL_PROFILE,
    icon: UserRoundIcon,
  },
];

const DRAWER_NAV_ITEMS: (NavItem & { label: string })[] = [
  {
    label: "محصولات",
    href: ROUTES.PRODUCTS,
    icon: PackageIcon,
    matchExact: true,
  },
  {
    label: "افزودن محصول",
    href: ROUTES.PRODUCTS_CREATE_UPDATE,
    icon: PackagePlusIcon,
  },
  {
    label: "رفتن به فروشگاه",
    href: ROUTES.HOME,
    icon: StoreIcon,
    matchExact: true,
  },
];

function isRouteActive(pathname: string, item: NavItem): boolean {
  return item.matchExact
    ? pathname === item.href
    : pathname.startsWith(item.href);
}

/**
 * Floating 3-item mobile bottom navigation bar with a menu drawer for all pages.
 */
export function MobileBottomNav() {
  const pathname = usePathname();
  const [openAtPathname, setOpenAtPathname] = useState<string | null>(null);
  const menuOpen = openAtPathname === pathname;
  const setActionSlot = useSetMobileNavActionSlot();

  const isDrawerRouteActive = DRAWER_NAV_ITEMS.some(
    (item) =>
      !PRIMARY_NAV_ITEMS.some((primary) => primary.href === item.href) &&
      isRouteActive(pathname, item),
  );

  const {
    containerRef: listRef,
    activeIndex: resolvedActiveIndex,
    isReady,
    indicatorProps,
  } = useSpringIndicator<HTMLUListElement>({
    activeStates: PRIMARY_NAV_ITEMS.map(
      (item) => !menuOpen && isRouteActive(pathname, item),
    ),
    fallbackIndex:
      menuOpen || isDrawerRouteActive ? PRIMARY_NAV_ITEMS.length : -1,
  });

  return (
    <>
      <nav
        aria-label="ناوبری پنل فروشنده"
        className="pointer-events-none fixed inset-x-0 bottom-2.5 z-30 flex items-center justify-center gap-2.5 px-4 mobile-lg:gap-3"
      >
        <div
          ref={setActionSlot}
          className="pointer-events-auto shrink-0 empty:hidden"
        />

        <ul
          ref={listRef}
          className="border-border bg-background/95 recessed pointer-events-auto relative flex w-fit max-w-lg justify-between gap-0.5 rounded-3xl border px-1.5 py-px shadow-lg backdrop-blur-md mobile-lg:gap-1 mobile-lg:px-2 [&>li]:relative [&>li]:z-10 [&>li]:max-w-23 [&>li]:min-w-12 mobile-lg:[&>li]:min-w-17"
        >
          {isReady && (
            <div
              {...indicatorProps}
              className={cn(
                "bg-primary/10 pointer-events-none absolute inset-y-1.5 left-0 rounded-xl",
                indicatorProps.className,
              )}
            />
          )}

          {PRIMARY_NAV_ITEMS.map((item, index) => {
            const isActive = resolvedActiveIndex === index;
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex min-h-13 flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-200",
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            );
          })}

          <li>
            <button
              type="button"
              aria-label="منوی صفحات"
              aria-expanded={menuOpen}
              onClick={() => setOpenAtPathname(pathname)}
              className={cn(
                "flex min-h-13 w-full flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-200",
                resolvedActiveIndex === PRIMARY_NAV_ITEMS.length
                  ? "text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <MenuIcon className="size-5 shrink-0" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </nav>

      <DrawerDialog
        open={menuOpen}
        onOpenChange={(open) => setOpenAtPathname(open ? pathname : null)}
        title="صفحات پنل فروشنده"
      >
        <ul className="flex flex-col gap-1.5">
          {DRAWER_NAV_ITEMS.map((item) => {
            const isActive = isRouteActive(pathname, item);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={(e) => {
                    if (isActive) {
                      e.preventDefault();
                      setOpenAtPathname(null);
                    }
                  }}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-foreground hover:bg-muted/60",
                  )}
                >
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </DrawerDialog>
    </>
  );
}
