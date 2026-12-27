'use client';

import React, { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import styles from './ScrollingMenu.module.css';
import { useAudioManager } from '../../hooks/useAudioManager';
import { useEventListener, useGamepadScope } from '@/hooks';
import { useSwipe } from '@/hooks/useSwipe';
import { useMediaQuery } from '@/utils/responsiveUtils';
import {
  bladeTabId,
  CARD_GRID_QUERY,
  DASHBOARD_PANEL_ID,
  DASHBOARD_SCOPE_ID,
  getFrontCard,
} from '../../constants/dashboardNavigation';

interface ScrollingMenuProps {
  items: string[];
  onSelectionChange: (index: number) => void;
  onItemClick?: (index: number) => void;
  disabled?: boolean;
}

/** One notch of a wheel, however many events a trackpad makes of it. */
const WHEEL_INTERVAL_MS = 250;

/** Where a finger may start to change blade: the menu itself, or the cards. */
const SWIPE_AREA = `[data-blade-menu], #${DASHBOARD_PANEL_ID}`;

/** The remainder, never negative: the list has no ends. */
const wrap = (value: number, count: number) => ((value % count) + count) % count;

/**
 * Whether a move carried an item round the end of the list. It cannot travel there
 * through the rows between, so the stylesheet takes it out past the viewer instead.
 */
const wentRound = (depth: number, count: number) => {
  if (depth >= count) return 'arrives';
  return depth < 0 ? 'leaves' : undefined;
};

/**
 * Blade menu — the Xbox 360 dashboard's section switcher.
 *
 * As in the 2008 dashboard, the list moves and the highlight does not: the open
 * blade is always in front, next to the cards, and the rest recede behind it. This
 * component only says how deep each blade sits. The stylesheet makes that a stack
 * going up, or a row going right on a phone, and those two run opposite ways: the
 * stack shows what was passed, the row what comes next.
 *
 * Implemented as the WAI-ARIA tabs pattern with a roving tabindex: the whole
 * list is a single tab stop, and arrows move within it. Blanket `tabIndex={0}`
 * would turn every blade into its own tab stop and make keyboard navigation
 * worse than none.
 */
const ScrollingMenu: React.FC<ScrollingMenuProps> = ({
  items,
  onSelectionChange,
  onItemClick,
  disabled = false,
}) => {
  const count = items.length;
  /** `step` is how far the last move went, and which way. */
  const [{ selected, step }, setPosition] = useState({ selected: 0, step: 0 });
  const { playSound } = useAudioManager();
  // Input only: which way a finger has to go.
  const isRow = useMediaQuery(CARD_GRID_QUERY);
  const listRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastWheelRef = useRef(0);

  /**
   * Roving tabindex: move real focus to the newly selected blade, but only when
   * focus already lives inside the list. Selection is also driven globally by
   * arrow keys and the wheel, and stealing focus from elsewhere on the page
   * would be hostile.
   */
  const focusSelectedTab = useCallback((index: number) => {
    const list = listRef.current;
    if (!list || !list.contains(document.activeElement)) return;
    tabRefs.current[index]?.focus({ preventScroll: true });
  }, []);

  const move = (by: number) => {
    if (by === 0) return;
    const next = wrap(selected + by, count);
    setPosition({ selected: next, step: by });
    onSelectionChange(next);
    focusSelectedTab(next);
  };

  const stepBlade = (by: 1 | -1) => {
    playSound(by > 0 ? 'channelDown' : 'channelUp');
    move(by);
  };

  /**
   * Keyboard and controller only. The new blade replaces every card, including a
   * focused one, so focus goes to its front card. Inside the list it stays there.
   */
  const stepAndFocus = (by: 1 | -1) => {
    flushSync(() => stepBlade(by));
    if (listRef.current?.contains(document.activeElement)) return;
    getFrontCard()?.focus({ preventScroll: true });
  };

  /**
   * The blade list's half of the dashboard scope — the card stack contributes
   * `left`/`right` from `XboxDashboard`. Both halves live in one scope so a
   * modal pushed on top silences the whole dashboard at once.
   */
  useGamepadScope({
    id: DASHBOARD_SCOPE_ID,
    isScreen: true,
    enabled: !disabled,
    handlers: {
      up: () => stepAndFocus(-1),
      down: () => stepAndFocus(1),
    },
  });

  // Scroll wheel navigation
  useEventListener(
    disabled || typeof window === 'undefined' ? null : window,
    'wheel',
    (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      if (event.timeStamp - lastWheelRef.current < WHEEL_INTERVAL_MS) return;
      lastWheelRef.current = event.timeStamp;
      stepBlade(event.deltaY > 0 ? 1 : -1);
    },
    { passive: true },
  );

  // The menu follows the finger. Beside a card stack, sideways belongs to the cards.
  useSwipe({
    within: SWIPE_AREA,
    enabled: !disabled,
    handlers: isRow
      ? { left: () => stepBlade(1), right: () => stepBlade(-1) }
      : { up: () => stepBlade(1), down: () => stepBlade(-1) },
  });

  const playHoverSound = () => playSound('ting');

  const handleItemClick = (index: number) => {
    playSound('navigation');
    // The short way round.
    const ahead = wrap(index - selected, count);
    move(ahead > count / 2 ? ahead - count : ahead);
    onItemClick?.(index);
  };

  return (
    <nav className={styles.container} aria-label="Section navigation menu" data-blade-menu>
      <div
        ref={listRef}
        className={styles.menu}
        role="tablist"
        aria-orientation="vertical"
        style={{ '--menu-count': count } as React.CSSProperties}
      >
        {items.map((item, index) => {
          const passed = wrap(selected - index, count);
          const ahead = wrap(index - selected, count);
          return (
            <button
              key={item}
              type="button"
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={bladeTabId(index)}
              role="tab"
              aria-selected={index === selected}
              aria-controls={DASHBOARD_PANEL_ID}
              tabIndex={index === selected ? 0 : -1}
              className={styles.menuItem}
              style={{ '--passed': passed, '--ahead': ahead } as React.CSSProperties}
              data-stack={wentRound(wrap(passed - step, count) + step, count)}
              data-row={wentRound(wrap(ahead + step, count) - step, count)}
              onClick={() => handleItemClick(index)}
              onMouseEnter={playHoverSound}
              onFocus={playHoverSound}
            >
              {item}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default ScrollingMenu;
