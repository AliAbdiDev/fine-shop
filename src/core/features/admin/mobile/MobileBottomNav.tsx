"use client";

import { useState } from "react";

import { type Route } from "next";

import Link from "next/link";
import { usePathname } from "next/navigation";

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
import { cn } from "@/core/utils/helpers";

interface NavItem {
  label: string;
  href: Route;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    label: "محصولات",
    href: ROUTES.PRODUCTS,
    icon: PackageIcon,
    matchExact: true,
  },
  {
    label: "افزودن",
    href: ROUTES.PRODUCTS_CREATE_UPDATE,
    icon: PackagePlusIcon,
  },
];

const DRAWER_NAV_ITEMS: NavItem[] = [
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
    label: "کاربران",
    href: ROUTES.USERS,
    icon: UsersIcon,
  },
  {
    label: "پروفایل من",
    href: ROUTES.PANEL_PROFILE,
    icon: UserRoundIcon,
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

  const isDrawerRouteActive =
    pathname.startsWith(ROUTES.USERS) ||
    pathname.startsWith(ROUTES.PANEL_PROFILE);

  return (
    <>
      <nav
        aria-label="ناوبری پنل فروشنده"
        className="pointer-events-none fixed inset-x-0 bottom-2.5 z-30 flex justify-center px-3"
      >
        <ul className="border-border bg-background/95 pointer-events-auto flex w-fit max-w-lg justify-between gap-1 rounded-2xl border p-1.5 shadow-lg backdrop-blur-md *:w-23">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive = isRouteActive(pathname, item);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl py-0.5 text-[10px] transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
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
                "flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-xl py-0.5 text-[10px] transition-colors",
                isDrawerRouteActive || menuOpen
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <MenuIcon className="size-4.5 shrink-0" aria-hidden="true" />
              <span className="truncate">منو</span>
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
