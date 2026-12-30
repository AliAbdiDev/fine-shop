"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useState,
} from "react";

import { createPortal } from "react-dom";

import { cn } from "cn";
import { Loader2, SaveIcon } from "lucide-react";
import { useFormState } from "react-hook-form";

type MobileNavActionContextValue = {
  slotElement: HTMLDivElement | null;
  setSlotElement: (el: HTMLDivElement | null) => void;
};

const MobileNavActionContext =
  createContext<MobileNavActionContextValue | null>(null);

export function MobileNavActionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [slotElement, setSlotElement] = useState<HTMLDivElement | null>(null);

  return (
    <MobileNavActionContext.Provider value={{ slotElement, setSlotElement }}>
      {children}
    </MobileNavActionContext.Provider>
  );
}

export function useMobileNavActionSlot() {
  const ctx = useContext(MobileNavActionContext);
  return ctx?.slotElement ?? null;
}

export function useSetMobileNavActionSlot() {
  const ctx = useContext(MobileNavActionContext);
  return ctx?.setSlotElement ?? null;
}

export interface MobileNavSubmitActionProps {
  /** Matches the target <form id="..."> attribute so the portaled button submits it. */
  form: string;
  ariaLabel: string;
  disabled?: boolean;
  loading?: boolean;
  requireDirty?: boolean;
  className?: string;
}

/**
 * Renders an icon-only submit capsule next to the mobile bottom navbar via portal.
 * Must be rendered inside a SmartForm <Form> so it tracks RHF submission state.
 */
export function MobileNavSubmitAction({
  form,
  ariaLabel,
  disabled = false,
  loading = false,
  requireDirty = false,
  className,
}: MobileNavSubmitActionProps) {
  const slotElement = useMobileNavActionSlot();
  const { isSubmitting, isDirty } = useFormState();

  if (!slotElement) {
    return null;
  }

  const isLoading = isSubmitting || loading;
  const isDisabled =
    disabled || isLoading || (requireDirty && !isDirty) || false;

  return createPortal(
    <button
      type="submit"
      form={form}
      aria-label={ariaLabel}
      title={ariaLabel}
      disabled={isDisabled}
      data-slot="mobile-nav-submit"
      data-submitting={isLoading || undefined}
      className={cn(
        "border-border bg-background/95 text-foreground hover:bg-muted focus-visible:ring-ring flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border shadow-lg backdrop-blur-md transition-all duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      {isLoading ? (
        <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        <SaveIcon className="size-5 shrink-0" aria-hidden="true" />
      )}
    </button>,
    slotElement,
  );
}
