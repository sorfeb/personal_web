/**
 * Windows Media Player skin-based music player component
 * Main player that loads and renders WMP skins
 */

'use client';

import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ClickableRegion, SkinAssets, SkinDefinition, SkinElement, Track } from '@/types/wmp';
import { playbackStatus } from '@/lib/wmp/playerModel';
import { findElementById, markScreen, parseSkinManifest } from '@/lib/wmp/skinParser';
import { loadSkinAssets } from '@/lib/wmp/assetLoader';
import { resolveLayout } from '@/lib/wmp/layout';
import {
  parseAllButtonGroups,
  REGION_HANDLER_KEYS,
  type RegionHandlerKey,
} from '@/lib/wmp/regionMapper';
import { DEFAULT_SKIN, type SkinManifest } from '@/lib/wmp/skinRegistry';
import { openSkin } from '@/lib/wmp/skinSource';
import { useWMPPlayer } from '@/hooks/useWMPPlayer';
import { useMountEffect } from '@/hooks';
import { useAudioManager } from '@/hooks/useAudioManager';
import { useAchievements } from '@/hooks/useAchievements';
import { useNavigationSound } from '@/hooks/useNavigationSound';
import { focusControl, focusPlay } from './playerFocus';
import type { SkinControl } from './WMPButton';
import { WMPCanvas } from './WMPCanvas';
import { WMPPlaylistDrawer } from './WMPPlaylistDrawer';
import { SpotifyEmbed } from './engines/SpotifyEmbed';
import styles from './WMPPlayer.module.css';

/** Which way a drawer slides out of the head. */
export type DrawerSide = 'left' | 'right';

/** A skin ready to be drawn. */
interface LoadedSkin {
  skin: SkinManifest;
  definition: SkinDefinition;
  assets: SkinAssets;
  clickRegions: Map<SkinElement, ClickableRegion[]>;
  close: () => void;
}

interface WMPPlayerProps {
  /** Which installed skin to render. See `src/lib/wmp/skinRegistry.ts`. */
  skin: SkinManifest;
  playlist?: Track[]; // Optional playlist
  autoPlay?: boolean;
  onClose?: () => void; // Callback when close button is clicked
  onMinimize?: () => void; // Callback when minimize button is clicked
  /** The skin's controls are on screen. */
  onReady?: (skin: SkinManifest) => void;
  /** The skin that was picked is on its way, or is here, or is not coming. */
  onWaiting?: (isWaiting: boolean) => void;
  /** A drawer opened on this side, or closed. */
  onDrawerChange?: (side: DrawerSide | null) => void;
}

export function WMPPlayer({
  skin,
  playlist = [],
  autoPlay = false,
  onClose,
  onMinimize,
  onReady,
  onWaiting,
  onDrawerChange,
}: WMPPlayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<LoadedSkin | null>(null);
  const loadedRef = useRef<LoadedSkin | null>(null);
  /** What is happening to the skin that was picked, while it is not on screen. */
  const [note, setNote] = useState<{ text: string; isError: boolean } | null>(null);
  const skinDef = loaded?.definition ?? null;

  const { playSound } = useAudioManager();
  const { unlock } = useAchievements();
  const { navigateWithSound } = useNavigationSound();
  const player = useWMPPlayer();

  /*
   * Regions live for the skin's lifetime, but they are parsed once per skin, so
   * their handlers read the current handler map through a ref at click time
   * instead of baking in that render's closures.
   */
  const open = async (wanted: SkinManifest): Promise<LoadedSkin> => {
    const files = await openSkin(wanted);
    const definition = parseSkinManifest(files.manifest);
    if (wanted.screen) markScreen(definition, wanted.screen);
    // Assets first: resolving `jscript:x.width` arithmetic needs the natural
    // dimensions of the bitmaps those elements draw.
    const assets = await loadSkinAssets(files.urlOf, definition);
    resolveLayout(definition, assets);
    const liveHandlers = new Map<string, () => void>(
      REGION_HANDLER_KEYS.map((key) => [key, () => clickHandlersRef.current[key]()]),
    );
    const clickRegions = parseAllButtonGroups(
      definition.view.elements,
      assets.mappings,
      liveHandlers,
    );
    return { skin: wanted, definition, assets, clickRegions, close: files.close };
  };

  const show = (next: LoadedSkin) => {
    loadedRef.current?.close();
    loadedRef.current = next;
    setLoaded(next);
  };

  // effect:audited — multi-step async skin load (download + manifest parse +
  // asset preload + layout resolve + region parse). The skin on screen stays, and
  // stays usable, until the next one is ready: an archived one can take a while.
  //
  // Depending on the whole `skin` object is safe because the registry hands
  // back a stable reference per skin, so this re-runs when the selected skin
  // actually changes rather than on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let cancelled = false;

    /** Whether it is on screen now. Another may have been picked on the way. */
    const load = async (wanted: SkinManifest) => {
      const next = await open(wanted);
      if (cancelled) next.close();
      else show(next);
    };

    const loadSkinData = async () => {
      if (loadedRef.current?.skin === skin) {
        onWaiting?.(false);
        return setNote(null);
      }
      onWaiting?.(true);
      setNote({
        text: 'item' in skin ? `Getting ${skin.label} from the Internet Archive` : 'Loading skin',
        isError: false,
      });
      try {
        await load(skin);
        if (cancelled) return;
        onWaiting?.(false);
        setNote(null);
      } catch (err) {
        console.warn(`Failed to load the ${skin.label} skin:`, err);
        if (cancelled) return;
        onWaiting?.(false);
        setNote({
          text:
            'item' in skin
              ? `The Internet Archive did not send ${skin.label}`
              : 'Failed to load skin',
          isError: true,
        });
        // A remembered skin that is out of reach must not take the player with it.
        if (!loadedRef.current && skin !== DEFAULT_SKIN) await load(DEFAULT_SKIN).catch(() => {});
      }
    };

    void loadSkinData();

    return () => {
      cancelled = true;
    };
  }, [skin]);

  useMountEffect(() => () => loadedRef.current?.close());

  // effect:audited — the skin arrives after the player opens, so no event handler
  // can tell the window that there is a Play button to focus now.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (loaded) onReady?.(loaded.skin);
  }, [loaded]);

  // effect:audited — headspace draws Pause over Play, so whichever was pressed
  // disappears under the focus. A track that ends does the same with no press.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (!active || !rootRef.current?.contains(active)) return;
    if (getComputedStyle(active).visibility === 'hidden') focusPlay(rootRef.current);
  }, [player.state.isPlaying]);

  // effect:audited — sync incoming playlist prop into the useWMPPlayer hook's
  // internal state. Using useEffect because the hook exposes imperative setters
  // (setPlaylist, play) rather than accepting the playlist as a controlled prop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (playlist.length > 0) {
      player.setPlaylist(playlist);
    }
  }, [playlist]);

  // effect:audited — honor autoPlay on first load. Same imperative-setter
  // constraint as above; fires when either `autoPlay` or `playlist` change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (autoPlay && playlist.length > 0 && !player.state.isPlaying) {
      player.play();
    }
  }, [autoPlay, playlist]);

  /*
   * Buttongroup handlers. The Record type makes adding a key to
   * REGION_HANDLER_KEYS without handling it here a type error.
   */
  const createClickHandlers = (): Record<RegionHandlerKey, () => void> => {
    const withClick = (action?: () => void) => () => {
      playSound('click');
      action?.();
    };

    return {
      playelement: withClick(() => {
        if (!player.state.isPlaying) player.play();
      }),
      pausebutton: withClick(player.pause),
      playpause: withClick(() => {
        if (player.state.isPlaying) player.pause();
        else player.play();
      }),
      stopelement: withClick(() => {
        // Stopping rewinds, and YouTube starts a track that has not played yet
        // when it is told to seek.
        if (!player.state.isStopped) player.stop();
      }),
      nextelement: withClick(player.next),
      prevelement: withClick(player.prev),
      mute: withClick(player.toggleMute),
      minimize: withClick(onMinimize),
      close: withClick(onClose),
      returnToMediaCenter: () => navigateWithSound('/music', 'navigation'),
    };
  };

  /*
   * Refreshed every render (same pattern as currentTrackRef in useWMPPlayer)
   * so the skin regions parsed once in the load effect never invoke a stale
   * closure over `player`.
   */
  const clickHandlers = createClickHandlers();
  const clickHandlersRef = useRef(clickHandlers);
  clickHandlersRef.current = clickHandlers;

  const { eqDrawerOpen, playlistDrawerOpen } = player.state;

  const togglePlaylist = () => {
    playSound('click');
    unlock('deep-cuts');
    player.togglePlaylistDrawer();
    onDrawerChange?.(playlistDrawerOpen ? null : 'right');
  };
  // The skin calls this drawer an equalizer. Volume is what works in it.
  const toggleVolume = () => {
    playSound('click');
    player.toggleEqDrawer();
    onDrawerChange?.(eqDrawerOpen ? null : 'left');
  };
  const playlistToggle = {
    label: playlistDrawerOpen ? 'Close playlist' : 'Open playlist',
    onPress: togglePlaylist,
  };
  const volumeToggle = {
    label: eqDrawerOpen ? 'Close volume controls' : 'Open volume controls',
    onPress: toggleVolume,
  };

  /*
   * Buttons outside any buttongroup, passed live to WMPCanvas each render.
   * WMPButton looks them up by element.id, then by what the element does.
   */
  const topLevelControls = new Map<string, SkinControl>([
    ...REGION_HANDLER_KEYS.map((key) => [key, { onPress: clickHandlers[key] }] as const),
    ['bPl', playlistToggle],
    ['bPlHandle', playlistToggle],
    ['bEq', volumeToggle],
    ['bEqHandle', volumeToggle],
    // These two slide out of sight with their drawer, so focus moves to its twin.
    [
      'bPlClose',
      {
        ...playlistToggle,
        onPress: () => {
          togglePlaylist();
          focusControl(rootRef.current, 'bPl');
        },
      },
    ],
    [
      'bEqClose',
      {
        ...volumeToggle,
        onPress: () => {
          toggleVolume();
          focusControl(rootRef.current, 'bEq');
        },
      },
    ],
  ]);

  /*
   * The playlist overlay below is positioned from headspace's own geometry.
   * Detect the drawer it belongs to rather than checking the skin id, so a
   * future skin that reuses the same element ids gets it too.
   */
  const hasHeadspaceDrawer = useMemo(
    () => (skinDef ? findElementById(skinDef, 'sPlEar') !== null : false),
    [skinDef],
  );

  // A skin with a screen says this there.
  const playback = loaded?.skin.screen ? null : playbackStatus(player.state);
  const shown =
    note ?? (playback ? { text: playback, isError: player.state.error !== null } : null);

  const status = shown && (
    <div className={shown.isError ? styles.error : styles.loading} role="status">
      {shown.text}
    </div>
  );

  if (!loaded) {
    return (
      <div className={styles.playerShell} style={{ width: skin.width, height: skin.height }}>
        {status}
      </div>
    );
  }
  const { definition, assets, clickRegions } = loaded;

  return (
    <div
      ref={rootRef}
      className={styles.playerContainer}
      style={{
        width: definition.view.width,
        height: definition.view.height,
      }}
    >
      <WMPCanvas
        skinDef={definition}
        assets={assets}
        clickRegions={clickRegions}
        topLevelControls={topLevelControls}
        playerState={player.state}
        onSeek={player.seek}
        onVolumeChange={player.setVolume}
      />

      {player.state.currentTrack?.source === 'spotify-embed' && (
        <div className={styles.embedOverlay}>
          <SpotifyEmbed track={player.state.currentTrack} />
        </div>
      )}

      {/*
       * Playlist drawer content layered over the sliding sPlEar subview.
       * It sits over the inner sPlView; the stylesheet has the coordinates,
       * and slides it in step with the drawer in WMPSubview.
       *
       * Gated on the skin actually declaring sPlEar: these are headspace's
       * coordinates, and painting them over a skin without that drawer would
       * drop a playlist in the middle of unrelated art.
       */}
      {hasHeadspaceDrawer && (
        <div
          className={styles.playlistDrawerOverlay}
          data-open={playlistDrawerOpen || undefined}
          data-no-drag
        >
          <WMPPlaylistDrawer
            playlist={player.state.playlist}
            currentIndex={player.state.playlistIndex}
            onSelect={(index) => {
              player.setPlaylistIndex(index);
              player.play();
            }}
          />
        </div>
      )}

      {status && <div className={styles.status}>{status}</div>}
    </div>
  );
}
