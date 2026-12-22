'use client';

import React, { memo } from 'react';
import XboxCard from '../XboxCard/card/XboxCard';
import styles from './XboxDashboard.module.css';
import { useAudioManager } from '../../hooks/useAudioManager';
import { useCardNavigation } from '../../hooks/useCardNavigation';
import { useUnfoldSound } from '../../hooks/useUnfoldSound';
import { useKeyboardNavigation } from '../../hooks/useKeyboardNavigation';
import { useGamepadScope } from '../../hooks/useGamepadScope';
import { useMediaQuery } from '../../utils/responsiveUtils';
import { stackPlacement } from '../../constants/cardAnimationConfig';
import {
  bladeTabId,
  CARD_GRID_QUERY,
  DASHBOARD_PANEL_ID,
  DASHBOARD_SCOPE_ID,
} from '../../constants/dashboardNavigation';
import type { DashboardData } from '../../types/dashboard';

interface XboxDashboardProps {
  activeIndex: number;
  data: DashboardData;
}

/**
 * The active blade's cards: a receding stack, or a scrolling grid on phones.
 *
 * Both are the same elements. This component only says how deep each card sits;
 * the stylesheet picks the arrangement. Rendering two trees and choosing in
 * JavaScript is what used to flash the desktop stack on phones.
 */
const XboxDashboard: React.FC<XboxDashboardProps> = memo(({ activeIndex, data }) => {
  const { playSound } = useAudioManager();
  // Input only: in the grid every card is visible, so there is nothing to step through.
  const isGrid = useMediaQuery(CARD_GRID_QUERY);

  const sectionName = Object.keys(data)[activeIndex];
  const cards = Object.values(data)[activeIndex];

  const { currentCardIndex, navigateLeft, navigateRight, canNavigateLeft, canNavigateRight } =
    useCardNavigation({ totalCards: cards.length, activeIndex });

  useUnfoldSound(activeIndex, !isGrid);

  const playHoverSound = () => playSound('ting');

  // Keyboard navigation (ArrowLeft/ArrowRight). Phase 3 migrates this onto the
  // same scope stack the gamepad already uses, so both share one router.
  useKeyboardNavigation({
    onLeft: navigateLeft,
    onRight: navigateRight,
    canGoLeft: canNavigateLeft,
    canGoRight: canNavigateRight,
    enabled: !isGrid,
  });

  // The card stack's half of the dashboard scope. No modal gate: an open modal
  // pushes its own scope on top of this one, which silences it without being told.
  useGamepadScope({
    id: DASHBOARD_SCOPE_ID,
    enabled: !isGrid,
    handlers: {
      left: navigateLeft,
      right: navigateRight,
      pageLeft: navigateLeft,
      pageRight: navigateRight,
    },
  });

  return (
    <section
      className={styles.dashboard}
      id={DASHBOARD_PANEL_ID}
      role="tabpanel"
      aria-labelledby={bladeTabId(activeIndex)}
    >
      <div className={styles.cards}>
        {cards.map((card, index) => {
          const { offset, scale } = stackPlacement(index - currentCardIndex);
          return (
            <div
              key={`${sectionName}-${index}-${card.title}`}
              className={styles.card}
              data-passed={index < currentCardIndex || undefined}
              style={
                {
                  '--card-index': index,
                  '--stack-offset': offset,
                  '--stack-scale': scale,
                  '--stack-order': cards.length - index,
                } as React.CSSProperties
              }
            >
              <XboxCard {...card} />
            </div>
          );
        })}
      </div>

      <div className={styles.pager}>
        <button
          type="button"
          className={styles.navArrow}
          onClick={navigateLeft}
          disabled={!canNavigateLeft}
          onMouseEnter={playHoverSound}
          aria-label="Navigate left"
        >
          &lt;
        </button>
        <span className={styles.position}>{`${currentCardIndex + 1} of ${cards.length}`}</span>
        <button
          type="button"
          className={styles.navArrow}
          onClick={navigateRight}
          disabled={!canNavigateRight}
          onMouseEnter={playHoverSound}
          aria-label="Navigate right"
        >
          &gt;
        </button>
      </div>
    </section>
  );
});

XboxDashboard.displayName = 'XboxDashboard';

export default XboxDashboard;
