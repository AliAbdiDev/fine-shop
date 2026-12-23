import localFont from "next/font/local";

import "./globals.css";
import { cn } from "cn";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { AppErrorBoundary } from "@/core/components/custom/AppErrorBoundary";
import { AppToaster } from "@/core/components/custom/AppToaster";
import { TooltipProvider } from "@/core/components/ui/tooltip";
import { MswProvider } from "@/core/mocks/configs/MswProvider";
import QueryProvider from "@/core/services/configs/query/QueryProvider";
import { AuthInitializer } from "@/core/states/auth";
import { getCookieValue } from "@/core/utils/cookie/serverCookie";

import { Suspense } from "react";

const vazirRegular = localFont({
  variable: "--vazir-regular",
  display: "swap",
  src: [
    {
      path: "../../public/fonts/vazir-normal/Vazir-Regular-FD-UI.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/vazir-normal/Vazir.woff",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/vazir-normal/Vazir.ttf",
      weight: "400",
      style: "normal",
    },
  ],
});

const vazirBold = localFont({
  variable: "--vazir-bold",
  display: "swap",
  fallback: ["Tahoma", "sans-serif"],
  adjustFontFallback: "Arial",
  src: [
    {
      path: "../../public/fonts/vazir-bold/Vazir-Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/fonts/vazir-bold/Vazir-Bold.woff",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/fonts/vazir-bold/Vazir-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={cn(
        vazirRegular.className,
        "h-full",
        "antialiased",
        vazirRegular.variable,
        vazirBold.variable,
      )}
    >
      <body>
        <TooltipProvider>
          <MswProvider>
            <Suspense fallback={null}>
              <AuthSeverWrraper />
            </Suspense>
            <QueryProvider>
              <AppErrorBoundary>
                <NuqsAdapter>{children}</NuqsAdapter>
              </AppErrorBoundary>
              <Suspense fallback={null}>
                <AppToaster />
              </Suspense>
            </QueryProvider>
          </MswProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}

async function AuthSeverWrraper() {
  const token = await getCookieValue("token");
  const userProfile = token?.trim()
    ? await getCookieValue("user-profile")
    : null;
  const userInfo = token?.trim() ? (userProfile ?? undefined) : null;

  return <AuthInitializer token={token} userInfo={userInfo} />;
}
