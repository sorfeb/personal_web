'use client';

import React, { memo, useState, useCallback, useRef } from 'react';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import { useAudioManager } from '@/hooks/useAudioManager';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import { DASHBOARD_SCOPE_ID } from '@/constants/dashboardNavigation';
import { trpc } from '@/utils/trpc';
import styles from './WMPGuideButton.module.css';

/**
 * WMPGuideButton
 *
 * Xbox 360 Guide Button-style toggle for the WMP player.
 * Sits in the dashboard header next to the ProfileCard.
 * Shows a green "ring of light" glow when the player is active.
 * Loads the default audio catalog on first click when no playlist is set.
 */
export const WMPGuideButton = memo(function WMPGuideButton() {
  const { isVisible, isMinimized, currentPlaylist, openWithPlaylist, togglePlayer } =
    useWMPPlayerContext();
  const { playSound } = useAudioManager();
  const [isLoadingPlaylist, setIsLoadingPlaylist] = useState(false);
  const hasFetchedRef = useRef(false);

  const isActive = isVisible && currentPlaylist.length > 0;
  const label = isVisible && !isMinimized ? 'Hide Music Player' : 'Show Music Player';

  const utils = trpc.useUtils();

  const loadDefaultPlaylist = useCallback(async () => {
    if (hasFetchedRef.current) return true;
    setIsLoadingPlaylist(true);

    try {
      const catalog = await utils.audio.getCatalog.fetch();
      if (!catalog || catalog.length === 0) return false;
      openWithPlaylist(catalog);
      hasFetchedRef.current = true;
      return true;
    } catch {
      return false;
    } finally {
      setIsLoadingPlaylist(false);
    }
  }, [utils, openWithPlaylist]);

  const handleClick = () => {
    if (isLoadingPlaylist) return;
    playSound('click');
    if (currentPlaylist.length > 0) togglePlayer();
    else void loadDefaultPlaylist();
  };

  // The D-pad belongs to the blades and cards, so it never lands here. X is the
  // controller's way to the music, as Start is to the Guide. It also brings back
  // a minimised player.
  useGamepadScope({
    id: DASHBOARD_SCOPE_ID,
    isScreen: true,
    handlers: { action: handleClick },
  });

  return (
    <button
      className={`${styles.guideButton} ${isActive ? styles.active : ''} ${isLoadingPlaylist ? styles.loading : ''}`}
      onClick={handleClick}
      // Not `disabled`: that would drop the focus the player hands back on closing.
      aria-busy={isLoadingPlaylist}
      aria-label={label}
      title={isLoadingPlaylist ? 'Loading playlist...' : label}
    >
      <div className={styles.innerRing}>
        {isLoadingPlaylist ? (
          <div className={styles.spinner} />
        ) : (
          <svg
            className={styles.icon}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" fill="currentColor" />
          </svg>
        )}
      </div>
      <span className={styles.hint} aria-hidden="true">
        X
      </span>
    </button>
  );
});
