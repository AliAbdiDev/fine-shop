"use client";

import { Fragment, useEffect, useState } from "react";

import { type Route } from "next";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/core/components/ui/breadcrumb";
import { useBreadCrumbSelector } from "@/core/states/breadcrumb";
import { cn } from "@/core/utils/helpers";

function getSegmentLabel(segment: string): string {
  const decoded = decodeURIComponent(segment);
  return decoded.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

type PanelBreadcrumbProps = {
  className?: string;
};

/**
 * Reusable breadcrumb navigation for panel headers.
 * Displays the full trail on desktop and only the active last segment on mobile.
 */
export function PanelBreadcrumb({ className }: PanelBreadcrumbProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const labels = useBreadCrumbSelector.useLabels();

  useEffect(() => {
    if (mounted) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, [mounted]);

  const allSegments = pathname.split("/").filter(Boolean);

  let basePath = "";
  let segments = allSegments;
  if (allSegments[0] === "admin") {
    basePath = "/admin";
    segments = allSegments.slice(1);
  }

  const breadcrumbs = segments.map((segment, index) => {
    const href = (basePath +
      "/" +
      segments.slice(0, index + 1).join("/")) as Route;
    const label = labels[href] ?? getSegmentLabel(segment);
    const isLast = index === segments.length - 1;

    return { href, label, isLast };
  });

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {mounted ? (
          breadcrumbs.length > 0 ? (
            breadcrumbs.map((item) => (
              <Fragment key={item.href}>
                <BreadcrumbItem
                  className={cn(!item.isLast && "hidden md:inline-flex")}
                >
                  {item.isLast ? (
                    <BreadcrumbPage className="truncate">
                      {item.label}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink render={<Link href={item.href} />}>
                      {item.label}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
                {!item.isLast && (
                  <BreadcrumbSeparator className="hidden md:inline-flex" />
                )}
              </Fragment>
            ))
          ) : (
            <BreadcrumbItem>
              <BreadcrumbPage>داشبورد</BreadcrumbPage>
            </BreadcrumbItem>
          )
        ) : (
          <div className="bg-accent/20 h-6 w-20 animate-pulse rounded-sm" />
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
