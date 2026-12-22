/**
 * Viewport queries for behaviour, never for layout.
 *
 * The server cannot know the viewport, so anything rendered from one of these
 * hooks ships the wrong markup to half the visitors and corrects it after
 * hydration. Lay out with CSS media or container queries, and use these only to
 * decide whether to listen for input or start something heavy.
 * Enforced by `personal-web/no-viewport-layout` (lint/plugin.mjs).
 */

import { useCallback, useSyncExternalStore } from 'react';

/** Matches the CSS breakpoint used across the module stylesheets. */
export const MOBILE_QUERY = '(width <= 768px)';

/**
 * Subscribe to a CSS media query.
 * @param serverValue - Returned on the server and for the hydrating render.
 */
export const useMediaQuery = (query: string, serverValue = false): boolean => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
};

export const useIsMobile = (serverValue = false): boolean =>
  useMediaQuery(MOBILE_QUERY, serverValue);
