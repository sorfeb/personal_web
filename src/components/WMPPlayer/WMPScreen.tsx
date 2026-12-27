'use client';

import { useState, type CSSProperties } from 'react';
import Icon from '@/components/ui/Icon';
import { playbackStatus } from '@/lib/wmp/playerModel';
import type { WMPPlayerState } from '@/types/wmp';
import styles from './WMPScreen.module.css';

interface WMPScreenProps {
  state: WMPPlayerState;
  /** Where the skin has its screen. */
  style: CSSProperties;
}

/**
 * The skin's screen, showing the album cover as WMP's own "Album Art" did. No
 * visualization: the browser cannot hear a YouTube song, so the bars would be
 * made up.
 */
export function WMPScreen({ state, style }: WMPScreenProps) {
  const track = state.currentTrack;
  const cover = track?.imageUrl;
  const [missing, setMissing] = useState<string | null>(null);

  return (
    <div data-part="wmp-screen" className={styles.screen} style={style}>
      {cover && cover !== missing ? (
        // eslint-disable-next-line @next/next/no-img-element -- YouTube's thumbnail, already the size it is
        <img
          key={cover}
          className={styles.cover}
          src={cover}
          alt=""
          decoding="async"
          onError={() => setMissing(cover)}
        />
      ) : (
        <Icon name="note" size={48} className={styles.blank} />
      )}
      <p className={styles.caption} role="status">
        {playbackStatus(state) ?? [track?.name, track?.artist].filter(Boolean).join(' · ')}
      </p>
    </div>
  );
}
