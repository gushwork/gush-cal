import { useCallback, useSyncExternalStore } from "react";

/**
 * Whether a CSS media query matches. False during server render and hydration,
 * so only use it inside client-only UI (e.g. under `<ClientOnly>`), or for
 * choices that can safely start as "no match".
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
