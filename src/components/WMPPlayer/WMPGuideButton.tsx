'use client';

import React, { memo, useState } from 'react';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import { useMountEffect } from '@/hooks';
import { useAudioManager } from '@/hooks/useAudioManager';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import { DASHBOARD_SCOPE_ID } from '@/constants/dashboardNavigation';
import { isWorthWarming, warmPlayer, whenIdle } from './warmPlayer';
import { ButtonBadge } from '@/components/ui/Button';
import { trpc } from '@/utils/trpc';
import styles from './WMPGuideButton.module.css';

/**
 * WMPGuideButton
 *
 * Xbox 360 Guide Button-style toggle for the WMP player.
 * Sits in the dashboard header next to the ProfileCard.
 * Shows a green "ring of light" glow when the player is active.
 * Loads the site's songs on first click when no playlist is set.
 */
export const WMPGuideButton = memo(function WMPGuideButton() {
  const { isVisible, isMinimized, currentPlaylist, openWithPlaylist, togglePlayer } =
    useWMPPlayerContext();
  const { playSound } = useAudioManager();
  const [isLoadingPlaylist, setIsLoadingPlaylist] = useState(false);

  const isActive = isVisible && currentPlaylist.length > 0;
  const label = isVisible && !isMinimized ? 'Hide Music Player' : 'Show Music Player';

  const utils = trpc.useUtils();

  const loadSongs = async () => {
    setIsLoadingPlaylist(true);
    try {
      const songs = await utils.audio.getYouTubePlaylist.fetch();
      // The console's own theme is the site's file, for when there is nothing else.
      openWithPlaylist(songs?.length ? songs : await utils.audio.getCatalog.fetch());
    } catch {
      // Nothing opened, and the button can be pressed again.
    } finally {
      setIsLoadingPlaylist(false);
    }
  };

  // Most of the wait for a first song is for YouTube itself. Not on a phone or a
  // metered connection, which should not pay for music nobody asked for yet.
  useMountEffect(() => (isWorthWarming() ? whenIdle(warmPlayer) : undefined));

  const handleClick = () => {
    if (isLoadingPlaylist) return;
    playSound('click');
    if (currentPlaylist.length > 0) togglePlayer();
    else void loadSongs();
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
      onPointerEnter={warmPlayer}
      onFocus={warmPlayer}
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
      <span className={styles.hint}>
        <ButtonBadge button="X" size="sm" />
      </span>
    </button>
  );
});
