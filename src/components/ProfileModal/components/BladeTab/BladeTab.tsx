'use client';

import React, { memo } from 'react';
import { useAudioManager } from '../../../../hooks/useAudioManager';
import type { BladeTabProps } from '../../types';
import styles from './BladeTab.module.css';

/**
 * One page of the Guide. On a wide screen it is a tall blade at the side of the
 * window and the open page's own tab is hidden; on a phone or in a short window
 * all of them line up as a bar. The stylesheet decides which.
 */
const BladeTab = memo<BladeTabProps>(({ page, side, depth, onClick }) => {
  const { playSound } = useAudioManager();

  const handleClick = () => {
    playSound('click');
    onClick();
  };

  return (
    // oxlint-disable-next-line personal-web/use-ui-button -- a blade tab, not button-shaped
    <button
      type="button"
      aria-label={page.label}
      aria-current={side === 'current' ? 'page' : undefined}
      className={`${styles.bladeTab} ${styles[side]} ${page.isLabelPersonal ? styles.personal : ''}`}
      style={{ '--blade-depth': depth } as React.CSSProperties}
      onClick={handleClick}
    >
      <span className={styles.tabLabel}>{page.label}</span>
    </button>
  );
});

BladeTab.displayName = 'BladeTab';

export default BladeTab;
