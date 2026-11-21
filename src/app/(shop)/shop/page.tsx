import { Suspense } from "react";

import { ExploreCatalog } from "@/core/features/shop/components/shop-explore/ExploreCatalog";

export default function ExplorePage() {
  return (
    <Suspense>
      <ExploreCatalog />
    </Suspense>
  );
}
