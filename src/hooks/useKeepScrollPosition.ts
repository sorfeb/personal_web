import { useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

// React warns when a server render meets useLayoutEffect.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Hold the reader's place when entries are added above it. The browser's own
 * scroll anchoring does nothing at the very top, which is where a "show older"
 * button is, so turn that off (`overflow-anchor: none`) and let this do both.
 *
 * @param firstKey - Identifies the first entry; a change means the top moved.
 */
export function useKeepScrollPosition(
  ref: RefObject<HTMLElement | null>,
  firstKey: string | undefined,
): void {
  const before = useRef<{ firstKey?: string; height: number }>({ height: 0 });

  useBeforePaint(() => {
    const element = ref.current;
    if (!element) return;
    const added = element.scrollHeight - before.current.height;
    if (before.current.firstKey && before.current.firstKey !== firstKey && added > 0) {
      element.scrollTop += added;
    }
    before.current = { firstKey, height: element.scrollHeight };
  });
}
