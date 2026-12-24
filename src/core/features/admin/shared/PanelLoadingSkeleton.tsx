import { PageSkeleton } from "@/core/components/custom/layout/Page";
import { MobileListSkeleton } from "@/core/features/admin/shared/mobile/MobileListSkeleton";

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
      <div className="tablet:hidden">
        <MobileListSkeleton count={mobileCount} />
      </div>
      <div className="hidden tablet:block">
        <PageSkeleton />
      </div>
    </>
  );
}
