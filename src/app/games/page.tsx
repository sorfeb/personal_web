'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import PageLayout from '@/components/PageLayout/PageLayout';
import GameChannelCard from '@/components/GameChannelCard';
import Button from '@/components/ui/Button';
import Tabs, { type TabsHandle } from '@/components/ui/Tabs';
import { PAGE_SCOPE_ID } from '@/constants/pageNavigation';
import { GAMES, SHELVES, type Game } from '@/data/gamesList';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import { useNavigationSound } from '@/hooks/useNavigationSound';
import styles from './Games.module.css';

const ALL = 'all';

const FILTERS = [
  { value: ALL, label: 'All' },
  ...SHELVES.map(({ id, tab }) => ({ value: id, label: tab })),
];

const onShelf = (id: string): readonly Game[] => {
  const shelf = SHELVES.find((candidate) => candidate.id === id);
  return shelf ? GAMES.filter(({ platform }) => shelf.platforms.includes(platform)) : GAMES;
};

const GamesPage = () => {
  const [filter, setFilter] = useState(ALL);
  const [shown, setShown] = useState<Game>(GAMES[0]);
  const tabsRef = useRef<TabsHandle>(null);
  const { navigateWithSound } = useNavigationSound();

  const changeShelf = (id: string) => {
    setFilter(id);
    setShown(onShelf(id)[0]);
  };

  const play = () => navigateWithSound(`/games/${shown.slug}`);

  // Before anything is chosen the page already shows a game, so A plays that one.
  const playShown = () => {
    const active = document.activeElement;
    if (active !== document.body && active?.getAttribute('role') !== 'tab') return false;
    play();
  };

  useGamepadScope({
    id: PAGE_SCOPE_ID,
    handlers: {
      pageLeft: () => tabsRef.current?.selectRelative(-1),
      pageRight: () => tabsRef.current?.selectRelative(1),
      confirm: playShown,
    },
  });

  return (
    <PageLayout title="Games" size="wide" variant="open">
      <PageLayout.Header />
      <PageLayout.Body>
        <p className={styles.intro}>
          {GAMES.length} games their makers gave away, emulated in your browser.
        </p>
        <Tabs
          ref={tabsRef}
          variant="plain"
          label="Platform"
          items={FILTERS}
          value={filter}
          onChange={changeShelf}
        >
          <Tabs.Panel value={filter} className={styles.panel}>
            <aside className={styles.shown} aria-label="About this game">
              <div className={styles.shownScreen}>
                <Image
                  className={styles.shownPicture}
                  src={`/assets/games/screens/${shown.slug}.webp`}
                  alt=""
                  fill
                  unoptimized
                />
              </div>
              <p className={styles.shownTitle}>{shown.title}</p>
              <p className={styles.shownMaker}>
                {shown.developer} · {shown.year}
              </p>
              <p>{shown.blurb}</p>
            </aside>
            <div>
              {SHELVES.filter(({ id }) => filter === ALL || filter === id).map((shelf) => {
                const games = onShelf(shelf.id);
                return (
                  <section key={shelf.id} className={styles.shelf} aria-labelledby={shelf.id}>
                    <h2 id={shelf.id} className={styles.shelfTitle}>
                      {shelf.title} <span className={styles.shelfCount}>{games.length}</span>
                    </h2>
                    <div className={styles.channelGrid}>
                      {games.map((game) => (
                        <GameChannelCard key={game.slug} game={game} onShow={setShown} />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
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
      <PageLayout.Prompts>
        <Button
          variant="ghost"
          size="sm"
          badge="A"
          clickSound={null}
          className={styles.playPrompt}
          onClick={play}
        >
          Play
        </Button>
      </PageLayout.Prompts>
    </PageLayout>
  );
};

export default GamesPage;
