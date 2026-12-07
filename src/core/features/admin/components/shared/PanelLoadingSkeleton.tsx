import { PageSkeleton } from "@/core/components/custom/layout/Page";
import { MobileListSkeleton } from "@/core/features/admin/components/mobile/MobileListSkeleton";

type PanelLoadingSkeletonProps = {
  mobileCount?: number;
};

/**
 * Responsive admin panel loading skeleton that renders `MobileListSkeleton`
 * below `md` and `PageSkeleton` from `md` upwards without client-side flicker.
 */
export function PanelLoadingSkeleton({
  mobileCount,
}: PanelLoadingSkeletonProps) {
  return (
    <>
      <div className="md:hidden">
        <MobileListSkeleton count={mobileCount} />
      </div>
      <div className="hidden md:block">
        <PageSkeleton />
      </div>
    </>
  );
}
