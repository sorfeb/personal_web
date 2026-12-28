/** One press of an arrow, in steps of the slider: five percent, or five seconds. */
const ARROW_STEP = 5;

/** Move a slider one arrow press. @returns whether `element` was a slider at all. */
export const adjustSlider = (element: Element | null, sign: 1 | -1): boolean => {
  if (!(element instanceof HTMLInputElement) || element.type !== 'range') return false;
  if (sign === 1) element.stepUp(ARROW_STEP);
  else element.stepDown(ARROW_STEP);
  // Changing a value from script is silent, and React listens for this event.
  element.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
};
