import { Suspense } from "react";

import { AuthServerWrapper } from "@/core/components/custom/AuthServerWrapper";

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <AuthServerWrapper />
      </Suspense>
      {children}
    </>
  );
}
