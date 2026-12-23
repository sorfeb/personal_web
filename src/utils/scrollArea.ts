/** One press of a direction. Short enough that no line of text is skipped. */
const STEP_PX = 120;
/** Presses closer together than this add up, instead of restarting the glide. */
const GLIDE_MS = 400;

const isScroller = (element: Element) => /auto|scroll/.test(getComputedStyle(element).overflowY);

/** Whether there is anything to scroll. */
export const overflows = (element: Element) => element.scrollHeight > element.clientHeight + 1;

/** The nearest scroll container around `from`, itself included, up to `root`. */
export const closestScroller = (from: Element | null, root: Element): HTMLElement | null => {
  for (let node = from; node && root.contains(node); node = node.parentElement) {
    if (isScroller(node)) return node as HTMLElement;
  }
  return null;
};

/** The largest scroll container in `root`: on a page, the one holding the content. */
export const mainScroller = (
  root: Element,
  { overflowing = false }: { overflowing?: boolean } = {},
): HTMLElement | null => {
  let main: HTMLElement | null = null;
  let mainSize = 0;
  for (const element of [root, ...root.querySelectorAll('*')]) {
    const size = element.clientWidth * element.clientHeight;
    if (size <= mainSize || (overflowing && !overflows(element)) || !isScroller(element)) continue;
    main = element as HTMLElement;
    mainSize = size;
  }
  return main;
};

/** @param sign - 1 for down, -1 for up. */
export const canScroll = (area: Element, sign: 1 | -1): boolean =>
  sign === 1
    ? area.scrollTop + area.clientHeight < area.scrollHeight - 1
    : area.scrollTop > 0 && overflows(area);

let glide: { area: Element; top: number; at: number } | null = null;

/** Scroll one step, smoothly, keeping up when the direction is held. */
export const stepScroll = (area: Element, sign: 1 | -1) => {
  const now = performance.now();
  const isGliding = glide?.area === area && now - glide.at < GLIDE_MS;
  const from = isGliding && glide ? glide.top : area.scrollTop;
  const top = Math.min(Math.max(from + sign * STEP_PX, 0), area.scrollHeight - area.clientHeight);
  glide = { area, top, at: now };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  area.scrollTo({ top, behavior: reduceMotion ? 'instant' : 'smooth' });
};
