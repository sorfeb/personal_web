'use client';

import React, { memo, useState } from 'react';
import { useRouter } from 'next/navigation';
import TVFrame from '@/components/TVFrame';
import Button from '@/components/ui/Button';
import VolumeControl from '@/components/VolumeControl/VolumeControl';
import { useAudioManager } from '@/hooks/useAudioManager';
import { useEmulator } from '@/hooks/useEmulator';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import { useMountEffect } from '@/hooks';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import { useVolume } from '@/context/VolumeContext';
import type { Game } from '@/data/gamesList';
import TouchPad from './TouchPad';
import styles from './GamePlayer.module.css';

interface GamePlayerProps {
  game: Game;
}

/** Mirrors --duration-fast: exits animate faster than entrances. */
const POWER_OFF_MS = 200;

/**
 * The living room: a fullscreen stage with a game playing inside a CRT
 * television. Quitting powers the set off first, then leaves the channel.
 *
 * Input model: useEmulator gives the game the controller and the keyboard; this
 * page's scope swallows every routed intent so the dashboard stays silent.
 */
const GamePlayer = memo<GamePlayerProps>(({ game }) => {
  const router = useRouter();
  // A press, not the page opening: an emulator is megabytes, and browsers let a page
  // make sound only after one.
  const [started, setStarted] = useState(false);
  const { playSound } = useAudioManager();
  const { isVisible: wmpVisible, hidePlayer: hideWmp } = useWMPPlayerContext();
  const { volume: siteVolume } = useVolume();

  const [powered, setPowered] = useState(true);
  // Local to this channel: the site volume until it is changed here, which never
  // touches the dashboard's level.
  const [ownVolume, setGameVolume] = useState<number | null>(null);
  const gameVolume = ownVolume ?? siteVolume;

  const quit = () => {
    if (!powered) return;
    setPowered(false);
    playSound('back');
    // Let the power-off animation finish before changing channel.
    window.setTimeout(() => router.push('/games'), POWER_OFF_MS);
  };

  const { screenRef, status, press } = useEmulator({
    game,
    enabled: started,
    volume: gameVolume,
    onQuitRequest: quit,
  });

  // One TV at a time: the WMP window would fight the game for audio.
  useMountEffect(() => {
    playSound('channelUp');
    if (wmpVisible) hideWmp();
  });

  const isPlaying = status === 'booting' || status === 'running';

  // While a game runs, a direction or B is swallowed simply by being unhandled;
  // `confirm` needs an explicit no-op, or the provider would click whatever holds
  // focus. useEmulator gives the buttons to the game instead.
  useGamepadScope({
    id: 'game-player',
    handlers: {
      confirm: () => {
        if (status === 'off') setStarted(true);
      },
      back: isPlaying ? undefined : quit,
    },
  });

  return (
    <div className={styles.stage} data-status={status}>
      <div className={styles.tvWrap}>
        <TVFrame powered={powered} label={`${game.title} · ${game.year}`}>
          {status === 'off' ? (
            <div className={styles.title}>
              <h1 className={styles.titleName}>{game.title}</h1>
              <p className={styles.titleEpisode}>{game.episode}</p>
              <Button badge="A" clickSound="navigation" onClick={() => setStarted(true)}>
                Start
              </Button>
            </div>
          ) : status === 'exited' ? (
            <div className={styles.title}>
              <p className={styles.offAirText}>OFF AIR</p>
              <Button variant="ghost" onClick={quit}>
                Back to games
              </Button>
            </div>
          ) : null}
          <div ref={screenRef} className={styles.screen} hidden={!isPlaying} />
        </TVFrame>
      </div>

      <footer className={styles.helpStrip}>
        <p className={styles.controls}>
          {status === 'booting' ? 'Tuning channel…' : game.controls}
        </p>
        <div className={styles.volume}>
          <VolumeControl
            value={gameVolume}
            onChange={setGameVolume}
            icon={game.iconUrl}
            label={`${game.title} volume`}
          />
        </div>
        <div className={styles.actions}>
          {isPlaying && (
            <span className={styles.hint}>
              Hold <b>B</b> to power off
            </span>
          )}
          <Button variant="ghost" badge="B" onClick={quit}>
            Power off
          </Button>
        </div>
      </footer>

      <TouchPad actions={game.actions} onPress={press} />
    </div>
  );
});

GamePlayer.displayName = 'GamePlayer';

export default GamePlayer;
