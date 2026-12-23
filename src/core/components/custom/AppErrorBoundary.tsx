"use client";

import { type ReactNode } from "react";

import { ErrorBoundary, type FallbackProps } from "react-error-boundary";

import { Button } from "@/core/components/ui/button";

function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const message =
    error instanceof Error && error.message
      ? error.message
      : "خطای غیرمنتظره‌ای در نمایش این بخش رخ داد.";

  return (
    <div
      role="alert"
      className="flex min-h-[50vh] w-full flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <div className="space-y-2">
        <h2 className="font-vazir-bold text-lg">مشکلی پیش آمد</h2>
        <p className="text-muted-foreground max-w-md text-sm">
          {process.env.NODE_ENV === "development"
            ? message
            : "خطای غیرمنتظره‌ای در نمایش این بخش رخ داد. لطفاً دوباره تلاش کنید."}
        </p>
      </div>
      <Button type="button" onClick={resetErrorBoundary}>
        تلاش مجدد
      </Button>
    </div>
  );
}

/**
 * Client-side error boundary wrapper for Next.js App Router subtrees.
 */
export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary
      FallbackComponent={ErrorFallback}
      onError={(error, info) => {
        if (process.env.NODE_ENV === "development") {
          console.error("[AppErrorBoundary]", error, info.componentStack);
        }
      }}
    >
      {children}
    </ErrorBoundary>
  );
}
