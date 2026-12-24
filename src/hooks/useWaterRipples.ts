import { useEffect } from 'react';
import { useMotionReduced } from './useMotionReduced';

declare global {
  interface JQuery {
    ripples(options?: Record<string, unknown>): JQuery;
    ripples(method: string, ...args: unknown[]): unknown;
  }
}

const RAIN_INTERVAL_MS = 300;
/** How long a touch ripple takes to die down, after which drawing stops. */
const SETTLE_MS = 4000;

/**
 * Water over the dashboard wallpaper (jQuery Ripples, WebGL).
 *
 * The simulation redraws every frame for as long as it runs, so:
 * - it loads when the page is idle, never competing with the first render
 * - with a mouse it rains continuously, and stops while the tab is hidden
 * - on touch it loads on the first touch and only runs while the water moves
 * - with reduced motion it never loads, or stops
 */
export const useWaterRipples = (enabled: boolean): void => {
  const reduced = useMotionReduced();

  useEffect(() => {
    if (!enabled || reduced) return;

    const water = document.querySelector<HTMLElement>('.crt');
    if (!water) return;

    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const cleanups: (() => void)[] = [];
    let cancelled = false;

    const start = async () => {
      const [{ default: $ }] = await Promise.all([import('jquery'), import('jquery.ripples')]);
      if (cancelled) return;

      const surface = $(water);
      surface.ripples({ resolution: 256, dropRadius: 20, perturbance: 0.04, interactive: true });
      cleanups.push(() => surface.ripples('destroy'));

      const drop = (x: number, y: number) =>
        surface.ripples('drop', x, y, 20, 0.04 + Math.random() * 0.04);

      if (isTouch) {
        let settle = 0;
        const wake = () => {
          surface.ripples('play');
          window.clearTimeout(settle);
          settle = window.setTimeout(() => surface.ripples('pause'), SETTLE_MS);
        };
        wake();
        window.addEventListener('pointerdown', wake, { passive: true });
        cleanups.push(() => {
          window.clearTimeout(settle);
          window.removeEventListener('pointerdown', wake);
        });
        return;
      }

      const rain = window.setInterval(() => {
        if (document.hidden) return;
        drop(Math.random() * water.clientWidth, Math.random() * water.clientHeight);
      }, RAIN_INTERVAL_MS);
      cleanups.push(() => window.clearInterval(rain));
    };

    const begin = () => {
      // Decorative: a browser without WebGL simply keeps the still wallpaper.
      start().catch(() => {});
    };

    if (isTouch) {
      window.addEventListener('pointerdown', begin, { once: true, passive: true });
      cleanups.push(() => window.removeEventListener('pointerdown', begin));
    } else if ('requestIdleCallback' in window) {
      const idle = window.requestIdleCallback(begin, { timeout: 4000 });
      cleanups.push(() => window.cancelIdleCallback(idle));
    } else {
      const timer = setTimeout(begin, 1500);
      cleanups.push(() => clearTimeout(timer));
    }

    return () => {
      cancelled = true;
      cleanups.reverse().forEach((cleanup) => cleanup());
    };
  }, [enabled, reduced]);
};
