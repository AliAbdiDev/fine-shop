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
import { dataPanel } from "@/core/features/admin/shared/sidebarData";
import { useBreadCrumbSelector } from "@/core/states/breadcrumb";

export default function Layout({ children }: LayoutProps<"/admin">) {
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
      <div className="hidden md:block">
        <AppSidebar data={dataPanel} side="right" variant="inset" />
      </div>

      <SidebarInset className="flex min-h-dvh w-full flex-col md:h-[calc(100vh-1rem)] md:overflow-hidden">
        <MobileAdminHeader />

        <div className="hidden md:block">
          <FloatingHeader />
        </div>

        <div className="bg-background w-full flex-1 px-3 py-4 pb-24 md:overflow-y-auto md:px-6 md:py-5">
          {children}
        </div>

        <MobileAdminNav />
      </SidebarInset>
    </SidebarProvider>
  );
}
