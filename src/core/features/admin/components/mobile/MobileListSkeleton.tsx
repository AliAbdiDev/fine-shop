"use client";

import { Skeleton } from "@/core/components/custom/layout/Page";

/**
 * Fluid card-shaped loading skeleton safe for narrow 360px mobile viewports.
 */
export function MobileListSkeleton({
  count = 3,
  showHeader = true,
}: {
  count?: number;
  showHeader?: boolean;
}) {
  return (
    <div className="flex w-full flex-col gap-3">
      {showHeader && (
        <>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-40 max-w-full" />
            <Skeleton className="h-4 w-full max-w-64" />
          </div>
          <Skeleton className="h-11 w-full rounded-2xl" />
        </>
      )}
      {Array.from({ length: count }).map((_, idx) => (
        <Skeleton key={idx} className="h-36 w-full rounded-2xl" />
      ))}
    </div>
  );
}
