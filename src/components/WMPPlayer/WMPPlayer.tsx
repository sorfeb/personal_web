/**
 * Windows Media Player skin-based music player component
 * Main player that loads and renders WMP skins
 */

'use client';

import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ClickableRegion, SkinAssets, SkinDefinition, SkinElement, Track } from '@/types/wmp';
import { findElementById, loadSkin } from '@/lib/wmp/skinParser';
import { loadSkinAssets } from '@/lib/wmp/assetLoader';
import { resolveLayout } from '@/lib/wmp/layout';
import {
  parseAllButtonGroups,
  REGION_HANDLER_KEYS,
  type RegionHandlerKey,
} from '@/lib/wmp/regionMapper';
import { manifestUrlFor, skinPathFor, type SkinManifest } from '@/lib/wmp/skinRegistry';
import { useWMPPlayer } from '@/hooks/useWMPPlayer';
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

interface WMPPlayerProps {
  /** Which installed skin to render. See `src/lib/wmp/skinRegistry.ts`. */
  skin: SkinManifest;
  playlist?: Track[]; // Optional playlist
  autoPlay?: boolean;
  onClose?: () => void; // Callback when close button is clicked
  onMinimize?: () => void; // Callback when minimize button is clicked
  /** The skin's controls are on screen. */
  onReady?: () => void;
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
  onDrawerChange,
}: WMPPlayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [skinDef, setSkinDef] = useState<SkinDefinition | null>(null);
  const [assets, setAssets] = useState<SkinAssets | null>(null);
  const [clickRegions, setClickRegions] = useState<Map<SkinElement, ClickableRegion[]>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { playSound } = useAudioManager();
  const { unlock } = useAchievements();
  const { navigateWithSound } = useNavigationSound();
  const player = useWMPPlayer();

  // effect:audited — multi-step async skin load (manifest parse + asset preload
  // + layout resolve + region parse). Converting to useQuery would require
  // decoupling the click-handler map from the skin-load pipeline; deferred.
  //
  // Depending on the whole `skin` object is safe because the registry hands
  // back a stable reference per id (see `getSkin`), so this re-runs when the
  // selected skin actually changes rather than on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let cancelled = false;

    async function loadSkinData() {
      try {
        setIsLoading(true);
        setError(null);

        const skinPath = skinPathFor(skin);

        // Parse the manifest named by the registry. Manifest filenames do not
        // follow from the folder name: 9SeriesDefault ships Corona.wms.
        const definition = await loadSkin(manifestUrlFor(skin));

        // Assets first: resolving `jscript:x.width` arithmetic needs the
        // natural dimensions of the bitmaps those elements draw.
        const skinAssets = await loadSkinAssets(skinPath, definition);
        resolveLayout(definition, skinAssets);

        /*
         * Regions live for the skin's lifetime, but this effect runs once per
         * skin — so region handlers read the current handler map through a
         * ref at click time instead of baking in this render's closures.
         */
        const liveHandlers = new Map<string, () => void>(
          REGION_HANDLER_KEYS.map((key) => [key, () => clickHandlersRef.current[key]()]),
        );

        // Parse buttongroups to create clickable regions
        const regions = parseAllButtonGroups(
          definition.view.elements,
          skinAssets.mappings,
          liveHandlers,
        );

        // A skin switch mid-load must not paint the losing skin's tree.
        if (cancelled) return;

        setSkinDef(definition);
        setAssets(skinAssets);
        setClickRegions(regions);
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load skin');
        setIsLoading(false);
      }
    }

    void loadSkinData();

    return () => {
      cancelled = true;
    };
  }, [skin]);

  // effect:audited — the skin arrives after the player opens, so no event handler
  // can tell the window that there is a Play button to focus now.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (skinDef) onReady?.();
  }, [skinDef]);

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
      stopelement: withClick(() => {
        // Stopping rewinds, and YouTube starts a track that has not played yet
        // when it is told to seek.
        if (!player.state.isStopped) player.stop();
      }),
      nextelement: withClick(player.next),
      prevelement: withClick(player.prev),
      minimize: withClick(onMinimize),
      close: withClick(onClose),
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
   * WMPButton looks them up by element.id, then element.type.
   */
  const topLevelControls = new Map<string, SkinControl>([
    ['pausebutton', { onPress: clickHandlers.pausebutton }],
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
    ['returnToMediaCenter', { onPress: () => navigateWithSound('/music', 'navigation') }],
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

  const shellSize = { width: skin.width, height: skin.height };

  if (isLoading) {
    return (
      <div className={styles.playerShell} style={shellSize}>
        <div className={styles.loading}>Loading skin</div>
      </div>
    );
  }

  if (error || !skinDef || !assets) {
    return (
      <div className={styles.playerShell} style={shellSize}>
        <div className={styles.error}>{error || 'Failed to load skin'}</div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={styles.playerContainer}
      style={{
        width: skinDef.view.width,
        height: skinDef.view.height,
      }}
    >
      <WMPCanvas
        skinDef={skinDef}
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

      {/* Hidden audio element managed by useWMPPlayer for `source: 'audio'` tracks. */}
    </div>
  );
}
