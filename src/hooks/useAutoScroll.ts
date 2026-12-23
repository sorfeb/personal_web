import { useEffect, RefObject } from 'react';
import { scrollBehavior } from '@/lib/motion';

/**
 * Pin a scrolling element to its end whenever the given dependencies change.
 * Useful for chat windows, logs, or anything that should stay on the latest
 * entry. Scrolls that element only: `scrollIntoView` would also move every
 * scroller around it, such as the page window.
 */
export function useAutoScroll<T extends HTMLElement>(
  ref: RefObject<T | null>,
  deps: unknown[],
): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const element = ref.current;
    element?.scrollTo({ top: element.scrollHeight, behavior: scrollBehavior() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
