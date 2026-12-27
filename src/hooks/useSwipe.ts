import { useRef } from 'react';
import { useEventListener } from './useEventListener';

type SwipeDirection = 'up' | 'down' | 'left' | 'right';

/** Shorter than this is a tap with an unsteady finger. */
const MIN_DISTANCE_PX = 40;
/** How much longer one axis has to be than the other. A diagonal is not an answer. */
const MIN_DOMINANCE = 1.5;

interface UseSwipeProps {
  /** Selector for where a swipe may start. */
  within: string;
  /** Named for the way the finger moves. Leave out what the browser should scroll. */
  handlers: Partial<Record<SwipeDirection, () => void>>;
  enabled?: boolean;
}

/** One finger, one direction, reported when it lifts. Scrolling is left alone. */
export const useSwipe = ({ within, handlers, enabled = true }: UseSwipeProps) => {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const target = !enabled || typeof window === 'undefined' ? null : window;

  useEventListener(target, 'touchstart', (event) => {
    const { touches } = event;
    const isInside = event.target instanceof Element && event.target.closest(within);
    startRef.current =
      isInside && touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
  });

  useEventListener(target, 'touchend', (event) => {
    const start = startRef.current;
    startRef.current = null;
    if (!start) return;

    const x = event.changedTouches[0].clientX - start.x;
    const y = event.changedTouches[0].clientY - start.y;
    const [long, short] = [Math.max(Math.abs(x), Math.abs(y)), Math.min(Math.abs(x), Math.abs(y))];
    if (long < MIN_DISTANCE_PX || long < short * MIN_DOMINANCE) return;

    if (Math.abs(x) > Math.abs(y)) handlers[x < 0 ? 'left' : 'right']?.();
    else handlers[y < 0 ? 'up' : 'down']?.();
  });
};
