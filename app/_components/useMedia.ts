import { useCallback, useSyncExternalStore } from "react";

export const DESKTOP = "(min-width: 1024px)";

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
