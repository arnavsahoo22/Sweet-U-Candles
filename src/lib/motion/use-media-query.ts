// Media queries that are safe to use for what the server renders.

import { useSyncExternalStore } from "react";

/** From here up the Scent Lab has room for a name beside every bottle on the shelf; below it, the oils are a list. */
export const SHELF_WINDOW = "(min-width: 1200px)";

/** Tracks a media query. The server cannot know the answer, so it renders with `onServer`. */
export function useMediaQuery(query: string, onServer = true): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => onServer,
  );
}

/**
 * True when the visitor asks for less movement. Use this one wherever the answer changes the page's
 * HTML: it matches the server's HTML first and then updates, which Motion's own hook does not.
 */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)", false);
}
