"use client";

import { useEffect } from "react";

import { usePathname } from "next/navigation";

import { AppSidebar } from "@/core/components/app-sidebar";
import { FloatingHeader } from "@/core/components/custom/layout/PanelHeader";
import { SidebarInset, SidebarProvider } from "@/core/components/ui/sidebar";
import {
  MobileAdminHeader,
  MobileAdminNav,
} from "@/core/features/admin/shared/mobile/MobileAdminShell";
import { MobileNavActionProvider } from "@/core/features/admin/shared/mobile/MobileNavActionContext";
import { dataPanel } from "@/core/features/admin/shared/sidebarData";
import { useBreadCrumbSelector } from "@/core/states/breadcrumb";

export function AdminLayoutShell({ children }: { children: React.ReactNode }) {
  const labels = useBreadCrumbSelector.useLabels();
  const currentPath = usePathname();

  useEffect(() => {
    if (!labels || !currentPath) return;

    const label = labels[currentPath];
    if (!label) return;

    if (document.title !== label) document.title = label;
  }, [labels, currentPath]);

  return (
    <SidebarProvider>
      <div className="hidden tablet:block">
        <AppSidebar data={dataPanel} side="right" variant="inset" />
      </div>

      <MobileNavActionProvider>
        <SidebarInset className="flex min-h-dvh w-full flex-col tablet:h-[calc(100vh-1rem)] tablet:overflow-hidden">
          <MobileAdminHeader />

          <div className="hidden tablet:block">
            <FloatingHeader />
          </div>

          <div className="bg-background w-full flex-1 px-3 py-4 pb-24 tablet:overflow-y-auto tablet:px-6 tablet:py-5">
            {children}
          </div>

          <MobileAdminNav />
        </SidebarInset>
      </MobileNavActionProvider>
    </SidebarProvider>
  );
}
