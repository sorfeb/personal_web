import type { Page } from '@playwright/test';

/** Standard mapping. */
const BUTTONS = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

type PadWindow = Window & { __pad: { tapped: number | null; reads: number } };

/** A simulated controller, plugged in from the start. Call before the page loads. */
export const connectPad = (page: Page) =>
  page.addInitScript(() => {
    const state: PadWindow['__pad'] = { tapped: null, reads: 0 };
    Object.assign(window, { __pad: state });
    navigator.getGamepads = () => {
      const { tapped } = state;
      state.tapped = null;
      state.reads += 1;
      const pad = {
        id: 'Test pad',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: performance.now(),
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({
          pressed: i === tapped,
          touched: i === tapped,
          value: i === tapped ? 1 : 0,
        })),
      };
      return [pad as unknown as Gamepad];
    };
    window.addEventListener('load', () => window.dispatchEvent(new Event('gamepadconnected')));
  });

/**
 * One short press: down for exactly one read of the pad, and up for the next.
 *
 * Not held for a time or a number of frames. A slow machine stretches those past the
 * point where a held direction starts to repeat.
 */
export const press = (page: Page, button: keyof typeof BUTTONS) =>
  page.evaluate(async (index) => {
    const { __pad: pad } = window as unknown as PadWindow;
    const from = pad.reads;
    pad.tapped = index;
    while (pad.reads < from + 2) await new Promise(requestAnimationFrame);
  }, BUTTONS[button]);
