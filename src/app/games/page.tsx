'use client';

import React from 'react';
import PageLayout from '../../components/PageLayout/PageLayout';
import GameChannelCard from '@/components/GameChannelCard';
import { GAMES } from '@/data/gamesList';
import styles from './Games.module.css';

const GamesPage = () => (
  <PageLayout title="Games">
    <PageLayout.Header />
    <PageLayout.Body>
      <div className={styles.intro}>
        <p>
          <i>
            DOS shareware and homebrew for the Game Boy family, emulated in your browser. Pick a
            channel.
          </i>
        </p>
      </div>
      <div className={styles.channelGrid}>
        {GAMES.map((game, index) => (
          <GameChannelCard key={game.slug} game={game} channel={index + 1} />
        ))}
      </div>
      <p className={styles.licenseNote}>
        Every game was given away by its author. The DOS games are the shareware episodes, complete
        and unmodified, with their original license; the others name their author and license before
        they start. Emulation by{' '}
        <a href="https://js-dos.com" target="_blank" rel="noopener noreferrer">
          js-dos
        </a>{' '}
        (GPL-2.0) and{' '}
        <a href="https://github.com/joamag/boytacean" target="_blank" rel="noopener noreferrer">
          Boytacean
        </a>{' '}
        (Apache-2.0). Made one of these and want it gone?{' '}
        <a
          href="https://github.com/sorfeb/personal_web/issues"
          target="_blank"
          rel="noopener noreferrer"
        >
          Say so
        </a>{' '}
        and it goes.
      </p>
    </PageLayout.Body>
  </PageLayout>
);

export default GamesPage;
