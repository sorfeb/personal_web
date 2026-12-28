import { useCallback, type RefObject } from 'react';
import { scrollBehavior } from '@/lib/motion';
import { adjustSlider } from '@/utils/slider';
import { canScroll, closestScroller, mainScroller, stepScroll } from '@/utils/scrollArea';
import { useAudioManager } from './useAudioManager';

/** A directional move request. Matches the four directional gamepad intents. */
export type SpatialDirection = 'up' | 'down' | 'left' | 'right';

/**
 * What counts as a navigation target.
 *
 * `[tabindex]` without a value filter is deliberate — the filter below drops
 * anything with `tabindex="-1"`, which is how Phase 1 removed the off-screen
 * dashboard cards from the tab order. Spatial navigation inherits that for free
 * rather than re-deriving "is this really reachable" from scratch.
 */
const FOCUSABLE_SELECTOR = ['a[href]', 'button', 'input', 'select', 'textarea', '[tabindex]'].join(
  ',',
);

/**
 * How much a candidate is punished for sitting off to the side of the travel
 * direction. At 3, a target three times further away but perfectly aligned
 * still beats a near one that is badly off-axis — which is what makes a grid
 * feel like a grid rather than a nearest-neighbour scatter.
 */
const CROSS_AXIS_PENALTY = 3;

/** Small enough that distance between centres only decides between equals. */
const TIE_BREAKER = 0.01;

/**
 * Minimum centre-to-centre travel, in px, before a candidate counts as being in
 * the requested direction. Guards against jitter between near-identical rects.
 */
const MIN_TRAVEL_PX = 1;

/** How much of a control must be on screen before it can be moved to, in px. */
const MIN_VISIBLE_PX = 24;

interface Point {
  x: number;
  y: number;
}

interface Candidate {
  element: HTMLElement;
  rect: DOMRect;
  centre: Point;
}

const centreOf = (rect: DOMRect): Point => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
});

/**
 * Whether an element can actually receive focus right now.
 *
 * Rect size is the load-bearing check: `display: none` and detached elements
 * both collapse to a zero-area rect, and it also catches elements clipped to
 * nothing — which `offsetParent` does not.
 */
const isReachable = (element: HTMLElement): boolean => {
  if (element.hasAttribute('disabled')) return false;
  if (element.tabIndex < 0) return false;
  if (element.closest('[aria-hidden="true"]')) return false;
  if (element.closest('[inert]')) return false;
  if (getComputedStyle(element).visibility === 'hidden') return false;

  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

/** The part of `rect` that the scroll areas around it, and the window, leave visible. */
const clipToView = (element: Element, rect: DOMRect, container: Element): DOMRect => {
  let top = Math.max(rect.top, 0);
  let bottom = Math.min(rect.bottom, window.innerHeight);

  let area = closestScroller(element.parentElement, container);
  while (area) {
    const view = area.getBoundingClientRect();
    top = Math.max(top, view.top);
    bottom = Math.min(bottom, view.bottom);
    area = area === container ? null : closestScroller(area.parentElement, container);
  }
  return new DOMRect(rect.left, top, rect.width, Math.max(bottom - top, 0));
};

/**
 * The gap between two rects along the axis *perpendicular* to travel, or 0 when
 * they overlap on it.
 *
 * Using the gap rather than centre distance is what makes alignment win: two
 * elements in the same row score an identical 0 here however tall they are, so
 * only the travel distance separates them. Centre distance would penalise a
 * tall neighbour for being tall.
 */
const crossAxisGap = (a: DOMRect, b: DOMRect, direction: SpatialDirection): number => {
  const horizontal = direction === 'left' || direction === 'right';
  const [aStart, aEnd] = horizontal ? [a.top, a.bottom] : [a.left, a.right];
  const [bStart, bEnd] = horizontal ? [b.top, b.bottom] : [b.left, b.right];

  return Math.max(0, aStart - bEnd, bStart - aEnd);
};

/**
 * Whether two rects sit side by side, so that neither is "down" from the other.
 * Cards in one row differ in height, which alone puts their centres apart.
 */
const isBeside = (a: DOMRect, b: DOMRect, direction: SpatialDirection): boolean => {
  if (crossAxisGap(a, b, direction) === 0) return false;
  const vertical = direction === 'up' || direction === 'down';
  const [aStart, aEnd] = vertical ? [a.top, a.bottom] : [a.left, a.right];
  const [bStart, bEnd] = vertical ? [b.top, b.bottom] : [b.left, b.right];

  const shared = Math.min(aEnd, bEnd) - Math.max(aStart, bStart);
  return shared > Math.min(aEnd - aStart, bEnd - bStart) / 2;
};

/** The edge you come in by: where travel starts for something inside the origin. */
const entryEdge = ({ left, top, width, height }: DOMRect, direction: SpatialDirection): DOMRect => {
  switch (direction) {
    case 'left':
      return new DOMRect(left + width, top, 0, height);
    case 'right':
      return new DOMRect(left, top, 0, height);
    case 'up':
      return new DOMRect(left, top + height, width, 0);
    case 'down':
      return new DOMRect(left, top, width, 0);
  }
};

/** The empty space between two rects in the direction of travel. */
const edgeGap = (from: DOMRect, to: DOMRect, direction: SpatialDirection): number => {
  switch (direction) {
    case 'left':
      return Math.max(from.left - to.right, 0);
    case 'right':
      return Math.max(to.left - from.right, 0);
    case 'up':
      return Math.max(from.top - to.bottom, 0);
    case 'down':
      return Math.max(to.top - from.bottom, 0);
  }
};

/** Signed centre-to-centre travel in the requested direction. Negative = wrong way. */
const travelTowards = (from: Point, to: Point, direction: SpatialDirection): number => {
  switch (direction) {
    case 'left':
      return from.x - to.x;
    case 'right':
      return to.x - from.x;
    case 'up':
      return from.y - to.y;
    case 'down':
      return to.y - from.y;
  }
};

/**
 * The best target in `direction`, or undefined at a dead end.
 *
 * Scoring is `edgeGap + crossGap * CROSS_AXIS_PENALTY`, lowest wins. Edges, not
 * centres, or a tall panel right below would lose to a small button off to the
 * side. Centres decide which way something lies, because neighbours may overlap
 * a little, and break ties.
 */
const nearest = (
  origin: Candidate,
  candidates: Candidate[],
  direction: SpatialDirection,
): Candidate | undefined => {
  let winner: Candidate | undefined;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    // Its ancestors are not elsewhere: we are already in them.
    if (candidate.element.contains(origin.element)) continue;

    const isInside = origin.element.contains(candidate.element);
    if (!isInside && isBeside(origin.rect, candidate.rect, direction)) continue;

    const from = isInside ? entryEdge(origin.rect, direction) : origin.rect;
    const travel = travelTowards(centreOf(from), candidate.centre, direction);
    if (travel < MIN_TRAVEL_PX) continue;

    const score =
      edgeGap(from, candidate.rect, direction) +
      crossAxisGap(from, candidate.rect, direction) * CROSS_AXIS_PENALTY +
      travel * TIE_BREAKER;
    if (score < bestScore) {
      bestScore = score;
      winner = candidate;
    }
  }
  return winner;
};

/**
 * Reading order, not DOM order: the top-left-most target is what a person
 * expects to land on. The 1px tolerance treats a row as a row despite sub-pixel
 * layout differences.
 */
const firstToRead = (candidates: Candidate[]): Candidate | undefined =>
  candidates.reduce<Candidate | undefined>((best, candidate) => {
    if (!best) return candidate;
    const sameRow = Math.abs(candidate.centre.y - best.centre.y) <= 1;
    if (sameRow) return candidate.centre.x < best.centre.x ? candidate : best;
    return candidate.centre.y < best.centre.y ? candidate : best;
  }, undefined);

interface UseSpatialNavigationProps {
  /** Search root. Focus never leaves it, which is what makes a modal trapped. */
  containerRef: RefObject<HTMLElement | null>;
  enabled?: boolean;
}

/**
 * Directional focus movement — the thing that makes a d-pad feel like a d-pad.
 *
 * DOM focus is the single source of truth: this hook reads `document.activeElement`,
 * picks a neighbour, and moves real focus there. It never maintains an index, so
 * Tab, screen readers and the pointer all stay in agreement with the controller.
 *
 * Only what is on screen can be moved to. When nothing in view lies that way the
 * content scrolls a step instead, so text between two links gets read and a page
 * without a single link still works. The search starts in the scroll area around
 * the current focus and widens to the container once that area reaches its end.
 */
export const useSpatialNavigation = ({
  containerRef,
  enabled = true,
}: UseSpatialNavigationProps) => {
  const { playSound } = useAudioManager();

  /**
   * Move one step in `direction`.
   *
   * @returns whether anything moved, so a caller can decide what a dead end
   *   means — a modal swallows it, a page might hand it back to a sibling.
   */
  const moveFocus = useCallback(
    (direction: SpatialDirection): boolean => {
      const container = containerRef.current;
      if (!enabled || !container) return false;

      // Left and right move a slider; up and down leave it.
      const active = document.activeElement;
      if (container.contains(active)) {
        if (direction === 'left' && adjustSlider(active, -1)) return true;
        if (direction === 'right' && adjustSlider(active, 1)) return true;
      }

      const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
        .filter(isReachable)
        .map((element) => {
          const full = element.getBoundingClientRect();
          const rect = clipToView(element, full, container);
          return { element, rect, centre: centreOf(rect), height: full.height };
        })
        .filter(({ rect, height }) => rect.height >= Math.min(height / 2, MIN_VISIBLE_PX));

      // Undefined when nothing here holds focus, or it was scrolled out of view.
      // The press is then an entry, not a move.
      const origin = candidates.find(({ element }) => element === active);
      const sign = direction === 'down' ? 1 : direction === 'up' ? -1 : null;

      let area = origin ? closestScroller(origin.element, container) : mainScroller(container);
      for (;;) {
        const region: HTMLElement = area ?? container;
        const within = candidates.filter(
          ({ element }) => element !== region && region.contains(element),
        );
        const target = origin ? nearest(origin, within, direction) : firstToRead(within);

        if (target) {
          // `preventScroll` first, so the browser's own jump never fights the
          // smooth scroll. `nearest` keeps an already-visible element still.
          target.element.focus({ preventScroll: true });
          if (closestScroller(target.element.parentElement, container)) {
            target.element.scrollIntoView({
              behavior: scrollBehavior(),
              block: 'nearest',
              inline: 'nearest',
            });
          }
          if (origin) playSound('ting');
          return true;
        }

        // From a header button there is no scroll area around the focus, only the
        // content below it.
        const scrollable = area ?? (sign ? mainScroller(container, { overflowing: true }) : null);
        if (sign && scrollable && canScroll(scrollable, sign)) {
          stepScroll(scrollable, sign);
          return true;
        }

        if (region === container) return false;
        area = closestScroller(region.parentElement, container);
      }
    },
    [enabled, containerRef, playSound],
  );

  return { moveFocus };
};
