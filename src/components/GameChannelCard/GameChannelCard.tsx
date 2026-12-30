'use client';

import React, { memo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import TVFrame from '@/components/TVFrame';
import { useAudioManager } from '@/hooks/useAudioManager';
import type { Game } from '@/data/gamesList';
import styles from './GameChannelCard.module.css';

interface GameChannelCardProps {
  game: Game;
}

/**
 * One game on the /games hub: a television showing its title screen.
 * A plain link under the hood, so every game is Tab-reachable and crawlable.
 */
const GameChannelCard = memo<GameChannelCardProps>(({ game }) => {
  const { playSound } = useAudioManager();

  return (
    <Link
      href={`/games/${game.slug}`}
      className={styles.card}
      onMouseEnter={() => playSound('ting')}
      onClick={() => playSound('channelUp')}
      aria-label={`Play ${game.title} (${game.year})`}
    >
      <TVFrame label={String(game.year)}>
        {/* Not optimized: it is a few pixels already, and they must stay sharp. */}
        <Image
          className={styles.picture}
          src={`/assets/games/screens/${game.slug}.webp`}
          alt=""
          fill
          unoptimized
        />
      </TVFrame>
      <span className={styles.gameTitle}>{game.title}</span>
      <span className={styles.developer}>{game.developer}</span>
      <p className={styles.blurb}>{game.blurb}</p>
    </Link>
  );
});

GameChannelCard.displayName = 'GameChannelCard';

export default GameChannelCard;
