'use client';

import React, { useRef, useState } from 'react';
import PageLayout from '@/components/PageLayout/PageLayout';
import GameChannelCard from '@/components/GameChannelCard';
import Tabs, { type TabsHandle } from '@/components/ui/Tabs';
import { PAGE_SCOPE_ID } from '@/constants/pageNavigation';
import { GAMES, SHELVES } from '@/data/gamesList';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import styles from './Games.module.css';

const ALL = 'all';

const FILTERS = [
  { value: ALL, label: 'All' },
  ...SHELVES.map(({ id, tab }) => ({ value: id, label: tab })),
];

const GamesPage = () => {
  const [filter, setFilter] = useState(ALL);
  const tabsRef = useRef<TabsHandle>(null);

  useGamepadScope({
    id: PAGE_SCOPE_ID,
    handlers: {
      pageLeft: () => tabsRef.current?.selectRelative(-1),
      pageRight: () => tabsRef.current?.selectRelative(1),
    },
  });

  return (
    <PageLayout title="Games" size="wide">
      <PageLayout.Header />
      <PageLayout.Body>
        <div className={styles.intro}>
          <p>
            <i>
              {GAMES.length} games their makers gave away, emulated in your browser. Pick a channel.
            </i>
          </p>
        </div>
        <Tabs
          ref={tabsRef}
          className={styles.filter}
          variant="segmented"
          label="Platform"
          items={FILTERS}
          value={filter}
          onChange={setFilter}
        >
          <Tabs.Panel value={filter}>
            {SHELVES.filter(({ id }) => filter === ALL || filter === id).map((shelf) => {
              const games = GAMES.filter(({ platform }) => shelf.platforms.includes(platform));
              return (
                <section key={shelf.id} className={styles.shelf} aria-labelledby={shelf.id}>
                  <h2 id={shelf.id} className={styles.shelfTitle}>
                    {shelf.title} <span className={styles.shelfCount}>{games.length}</span>
                  </h2>
                  <div className={styles.channelGrid}>
                    {games.map((game) => (
                      <GameChannelCard key={game.slug} game={game} />
                    ))}
                  </div>
                </section>
              );
            })}
          </Tabs.Panel>
        </Tabs>
        <p className={styles.licenseNote}>
          Every game was given away by its author. The DOS games are the shareware episodes,
          complete and unmodified, with their original license; the others name their author and
          license before they start. Emulation by{' '}
          <a href="https://js-dos.com" target="_blank" rel="noopener noreferrer">
            js-dos
          </a>{' '}
          (GPL-2.0),{' '}
          <a href="https://lukeworks.tech/tetanes" target="_blank" rel="noopener noreferrer">
            TetaNES
          </a>{' '}
          (MIT) and{' '}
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
};

export default GamesPage;
