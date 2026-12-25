/** Moving focus between skin controls, which are found by what they do. */

const canTakeFocus = (element: HTMLElement) =>
  element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';

/** Focus the first of `controls` that is showing. */
export const focusControl = (root: ParentNode | null, ...controls: string[]): boolean => {
  for (const control of controls) {
    const element = root?.querySelector<HTMLElement>(`[data-control="${control}"]`);
    if (!element || !canTakeFocus(element)) continue;
    element.focus({ preventScroll: true });
    return true;
  }
  return false;
};

/** headspace shows either Play or Pause, cerulean always both, others one for both. */
export const focusPlay = (root: ParentNode | null) =>
  focusControl(root, 'playelement', 'pausebutton', 'playpause');

/** Whether focus is where a click left it, so that moving it would only be in the way. */
export const isPointerFocus = () => {
  const active = document.activeElement;
  return (
    active !== null &&
    active !== document.body &&
    document.documentElement.dataset.input !== 'gamepad' &&
    !active.matches(':focus-visible')
  );
};
