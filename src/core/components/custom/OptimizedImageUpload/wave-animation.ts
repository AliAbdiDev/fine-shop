"use client";

import * as React from "react";

import {
  isBoolean,
  isFiniteNumber,
  isNullOrUndefined,
  isString,
} from "@sindresorhus/is";

import type { DeviceTier } from "@/lib/image-optimizer";

interface NetworkInformationLike {
  readonly saveData?: boolean;
  readonly effectiveType?: string;
}

interface NavigatorWithCapabilities extends Navigator {
  readonly deviceMemory?: number;
  readonly connection?: NetworkInformationLike;
  readonly mozConnection?: NetworkInformationLike;
  readonly webkitConnection?: NetworkInformationLike;
}

export interface WaveAnimationSignals {
  readonly isBrowser: boolean;
  readonly disabled: boolean;
  readonly isHidden: boolean;
  readonly prefersReducedMotion: boolean;
  readonly supportsMatchMedia: boolean;
  readonly supportsTransform3d: boolean;
  readonly saveData: boolean;
  readonly effectiveType: string | null;
  readonly deviceMemory: number | null;
  readonly hardwareConcurrency: number | null;
  readonly deviceTier: DeviceTier | null;
}

const SLOW_NETWORK_TYPES = new Set(["slow-2g", "2g"]);

/**
 * Pure gate determining whether the decorative wave overlay should run.
 * Fails closed (returns false) on low-end hardware, reduced motion, data saver,
 * hidden tabs, slow connections, or missing browser capability APIs.
 */
export function shouldEnableWaveAnimation(
  signals: WaveAnimationSignals,
): boolean {
  if (!signals.isBrowser || signals.disabled || signals.isHidden) {
    return false;
  }

  if (!signals.supportsMatchMedia || signals.prefersReducedMotion) {
    return false;
  }

  if (!signals.supportsTransform3d) {
    return false;
  }

  if (signals.saveData) {
    return false;
  }

  if (
    isString(signals.effectiveType) &&
    SLOW_NETWORK_TYPES.has(signals.effectiveType.toLowerCase())
  ) {
    return false;
  }

  if (signals.deviceTier === "low") {
    return false;
  }

  if (
    !isNullOrUndefined(signals.deviceMemory) &&
    isFiniteNumber(signals.deviceMemory) &&
    signals.deviceMemory <= 2
  ) {
    return false;
  }

  if (
    !isNullOrUndefined(signals.hardwareConcurrency) &&
    isFiniteNumber(signals.hardwareConcurrency) &&
    signals.hardwareConcurrency <= 2
  ) {
    return false;
  }

  // Block entry-level 3GB RAM phones paired with quad-core or weaker CPUs.
  if (
    !isNullOrUndefined(signals.deviceMemory) &&
    !isNullOrUndefined(signals.hardwareConcurrency) &&
    signals.deviceMemory <= 3 &&
    signals.hardwareConcurrency <= 4
  ) {
    return false;
  }

  return true;
}

function readWaveAnimationSignals(
  disabled: boolean,
  deviceTier: DeviceTier | null,
): WaveAnimationSignals {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      isBrowser: false,
      disabled,
      isHidden: true,
      prefersReducedMotion: true,
      supportsMatchMedia: false,
      supportsTransform3d: false,
      saveData: false,
      effectiveType: null,
      deviceMemory: null,
      hardwareConcurrency: null,
      deviceTier,
    };
  }

  let supportsMatchMedia = false;
  let prefersReducedMotion = true;

  if (typeof window.matchMedia === "function") {
    try {
      const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
      supportsMatchMedia = true;
      prefersReducedMotion = mql.matches === true;
    } catch {
      supportsMatchMedia = false;
      prefersReducedMotion = true;
    }
  }

  let supportsTransform3d = false;
  if (typeof CSS !== "undefined" && typeof CSS.supports === "function") {
    try {
      supportsTransform3d = CSS.supports("transform", "translate3d(0, 0, 0)");
    } catch {
      supportsTransform3d = false;
    }
  }

  const nav =
    typeof navigator !== "undefined"
      ? (navigator as NavigatorWithCapabilities)
      : undefined;
  const conn =
    nav?.connection ?? nav?.mozConnection ?? nav?.webkitConnection ?? undefined;

  const saveData = isBoolean(conn?.saveData) ? conn.saveData : false;
  const effectiveType = isString(conn?.effectiveType)
    ? conn.effectiveType
    : null;
  const deviceMemory = isFiniteNumber(nav?.deviceMemory)
    ? nav.deviceMemory
    : null;
  const hardwareConcurrency = isFiniteNumber(nav?.hardwareConcurrency)
    ? nav.hardwareConcurrency
    : null;

  return {
    isBrowser: true,
    disabled,
    isHidden: document.hidden === true,
    prefersReducedMotion,
    supportsMatchMedia,
    supportsTransform3d,
    saveData,
    effectiveType,
    deviceMemory,
    hardwareConcurrency,
    deviceTier,
  };
}

/**
 * Evaluates wave animation eligibility only while `active` is true, so idle
 * upload slots register zero listeners and allocate zero compositor layers.
 */
export function useWaveAnimationEnabled({
  active,
  disabled = false,
  deviceTier = null,
}: {
  readonly active: boolean;
  readonly disabled?: boolean;
  readonly deviceTier?: DeviceTier | null;
}): boolean {
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => {
      if (!active || disabled || typeof document === "undefined") {
        return () => {};
      }

      document.addEventListener("visibilitychange", onStoreChange);

      let mql: MediaQueryList | null = null;
      if (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function"
      ) {
        try {
          mql = window.matchMedia("(prefers-reduced-motion: reduce)");
          if (typeof mql.addEventListener === "function") {
            mql.addEventListener("change", onStoreChange);
          } else if (typeof mql.addListener === "function") {
            mql.addListener(onStoreChange);
          }
        } catch {
          mql = null;
        }
      }

      return () => {
        document.removeEventListener("visibilitychange", onStoreChange);
        if (mql) {
          if (typeof mql.removeEventListener === "function") {
            mql.removeEventListener("change", onStoreChange);
          } else if (typeof mql.removeListener === "function") {
            mql.removeListener(onStoreChange);
          }
        }
      };
    },
    [active, disabled],
  );

  const getSnapshot = React.useCallback(() => {
    if (!active || disabled) {
      return false;
    }
    return shouldEnableWaveAnimation(
      readWaveAnimationSignals(disabled, deviceTier),
    );
  }, [active, disabled, deviceTier]);

  return React.useSyncExternalStore(subscribe, getSnapshot, () => false);
}
