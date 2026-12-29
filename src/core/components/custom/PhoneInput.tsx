"use client";

import type * as React from "react";

import { cn } from "cn";
import { Phone } from "lucide-react";

import { Input } from "@/core/components/ui/input";

export function PhoneInput({
  className,
  placeholder = "۰۹۱۲۳۴۵۶۷۸۹",
  autoComplete = "tel",
  "aria-label": ariaLabel = "شماره تماس تلفن همراه",
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <div className="relative">
      <Input
        {...props}
        type="tel"
        dir="ltr"
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-label={ariaLabel}
        className={cn("pl-9 text-right", className)}
      />
      <Phone
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
    </div>
  );
}
