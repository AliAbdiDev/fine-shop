"use client";

import { type ReactNode } from "react";

import { cn } from "cn";
import { AlertCircle, Info } from "lucide-react";

export interface CartInlineAlertProps {
  variant: "warning" | "danger";
  children: ReactNode;
  className?: string;
  role?: "alert" | "status";
}

export function CartInlineAlert({
  variant,
  children,
  className,
  role,
}: CartInlineAlertProps) {
  const isDanger = variant === "danger";
  const Icon = isDanger ? AlertCircle : Info;

  return (
    <div
      role={role ?? (isDanger ? "alert" : "status")}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed",
        isDanger
          ? "border-destructive/25 bg-destructive/10 text-destructive"
          : "border-warning/40 bg-warning/15 text-warning-foreground",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1">{children}</p>
    </div>
  );
}
