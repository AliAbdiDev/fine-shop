import { Suspense } from "react";

import { AuthServerWrapper } from "@/core/components/custom/AuthServerWrapper";
import { AdminLayoutShell } from "@/core/features/admin/shared/AdminLayoutShell";

export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <Suspense fallback={null}>
        <AuthServerWrapper />
      </Suspense>
      <AdminLayoutShell>{children}</AdminLayoutShell>
    </>
  );
}
