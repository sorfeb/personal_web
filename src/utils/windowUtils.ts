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

/** The part of the screen the wardrobe leaves to the player. */
const STAGE = { left: 0.04, right: 0.54, top: 0.14, floor: 0.82 };

/**
 * Stand a window on the stage floor, shrunk if it has to be.
 *
 * @param body - The part of the window that is drawn, relative to it.
 * @returns where the window goes, and the spot its body stands on
 */
export const standIn = (body: Size & { left: number; top: number }, viewport: Size) => {
  const width = (STAGE.right - STAGE.left) * viewport.width;
  const floor = STAGE.floor * viewport.height;
  const scale = Math.min(
    1,
    width / body.width,
    (floor - STAGE.top * viewport.height) / body.height,
  );
  const middle = STAGE.left * viewport.width + width / 2;

  return {
    x: Math.round(middle - (body.left + body.width / 2) * scale),
    y: Math.round(floor - (body.top + body.height) * scale),
    scale,
    floor: Math.round(floor),
    spot: { x: Math.round(middle), width: Math.round(body.width * scale) },
  };
};
