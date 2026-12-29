import { useCallback, useEffect, useRef } from "react";

export function useScrollToTop(
  behavior: ScrollBehavior = "smooth",
  delayMs = 0,
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (delayMs > 0) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        window.scrollTo({ top: 0, behavior });
      }, delayMs);
      return;
    }

    window.scrollTo({ top: 0, behavior });
  }, [behavior, delayMs]);
}
