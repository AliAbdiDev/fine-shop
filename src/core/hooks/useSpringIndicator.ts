"use client";

import { useLayoutEffect, useRef, useState } from "react";

type IndicatorState = {
  x: number;
  width: number;
  ready: boolean;
};

type UseSpringIndicatorOptions = {
  /** Direct 0-based active index. Takes precedence over `activeStates`. */
  activeIndex?: number;
  /** Ordered boolean flags for each item; the first `true` item becomes active. */
  activeStates?: boolean[];
  /** Fallback index used when `activeIndex` is negative or no `activeStates` entry is `true`. */
  fallbackIndex?: number;
  /** CSS selector for child items inside the container. Defaults to `:scope > li`. */
  itemSelector?: string;
};

/**
 * Tracks the active child element inside a container and provides GPU-accelerated
 * spring-overshoot indicator props for smooth transitions (navbars, tabs, switches).
 */
export function useSpringIndicator<T extends HTMLElement = HTMLElement>({
  activeIndex: explicitIndex,
  activeStates,
  fallbackIndex = -1,
  itemSelector = ":scope > li",
}: UseSpringIndicatorOptions) {
  const matchedIndex = activeStates ? activeStates.indexOf(true) : -1;
  const resolvedIndex =
    explicitIndex !== undefined && explicitIndex >= 0
      ? explicitIndex
      : matchedIndex !== -1
        ? matchedIndex
        : fallbackIndex;

  const containerRef = useRef<T>(null);
  const [indicator, setIndicator] = useState<IndicatorState>({
    x: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || resolvedIndex < 0) {
      setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const items = container.querySelectorAll<HTMLElement>(itemSelector);
    const activeItem = items[resolvedIndex];
    if (!activeItem) return;

    setIndicator({
      x: activeItem.offsetLeft,
      width: activeItem.offsetWidth,
      ready: true,
    });
  }, [resolvedIndex, itemSelector]);

  return {
    containerRef,
    activeIndex: resolvedIndex,
    isReady: indicator.ready,
    indicatorProps: {
      "aria-hidden": true as const,
      className: "transition-spring-indicator",
      style: {
        width: `${indicator.width}px`,
        transform: `translate3d(${indicator.x}px, 0, 0)`,
      },
    },
  };
}
