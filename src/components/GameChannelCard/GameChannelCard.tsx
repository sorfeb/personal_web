'use client';

import React, { memo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useAudioManager } from '@/hooks/useAudioManager';
import type { Game } from '@/data/gamesList';
import styles from './GameChannelCard.module.css';

interface GameChannelCardProps {
  game: Game;
  /** Pointed at or focused: the page tells more about it. */
  onShow: (game: Game) => void;
}

/**
 * One game on the /games hub: its title screen, as large as the shelf allows.
 * A plain link under the hood, so every game is Tab-reachable and crawlable.
 */
const GameChannelCard = memo<GameChannelCardProps>(({ game, onShow }) => {
  const { playSound } = useAudioManager();

  return (
    <Link
      href={`/games/${game.slug}`}
      className={styles.card}
      onMouseEnter={() => {
        playSound('ting');
        onShow(game);
      }}
      onFocus={() => onShow(game)}
      onClick={() => playSound('channelUp')}
      aria-label={`Play ${game.title} (${game.year})`}
    >
      <span className={styles.screen}>
        {/* Not optimized: it is a few pixels already, and they must stay sharp. */}
        <Image
          className={styles.picture}
          src={`/assets/games/screens/${game.slug}.webp`}
          alt=""
          fill
          unoptimized
        />
      </span>
      <span className={styles.gameTitle}>{game.title}</span>
    </Link>
  );
});

GameChannelCard.displayName = 'GameChannelCard';

export default GameChannelCard;
