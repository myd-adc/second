import { useCallback, useSyncExternalStore } from "react";

export const DESKTOP = "(min-width: 1024px)";

/** For motion started from code; CSS has its own media query. */
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** null on the server and during hydration, when the screen is not known yet. */
export function useMedia(query: string): boolean | null {
  const subscribe = useCallback(
    (notify: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", notify);
      return () => m.removeEventListener("change", notify);
    },
    [query],
  );
  return useSyncExternalStore<boolean | null>(subscribe, () => window.matchMedia(query).matches, () => null);
}
