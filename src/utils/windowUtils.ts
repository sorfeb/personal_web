/** Position of a draggable window's top left corner, in viewport pixels. */
export interface WindowPosition {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

/**
 * How much of a window has to stay on screen, in each direction. Enough that a
 * corner of a round skin still leaves something solid to take hold of.
 */
const MIN_VISIBLE_PX = 96;

export const readViewport = (): Size => ({ width: window.innerWidth, height: window.innerHeight });

export const centreIn = (size: Size, viewport: Size): WindowPosition => ({
  x: Math.round((viewport.width - size.width) / 2),
  y: Math.round((viewport.height - size.height) / 2),
});

/**
 * Pull a window back until it can be reached.
 *
 * @param body - The part of the window that has to stay in reach, relative to it.
 */
export const keepReachable = (
  position: WindowPosition,
  body: Size & { left: number; top: number },
  viewport: Size,
): WindowPosition => {
  const clamp = (value: number, start: number, length: number, available: number) =>
    Math.min(Math.max(value, MIN_VISIBLE_PX - start - length), available - MIN_VISIBLE_PX - start);

  return {
    x: clamp(position.x, body.left, body.width, viewport.width),
    y: clamp(position.y, body.top, body.height, viewport.height),
  };
};
