'use client';

import React, { useState, useRef, memo } from 'react';
import { createPortal, flushSync } from 'react-dom';
import dynamic from 'next/dynamic';
import Button from '@/components/ui/Button';
import { WMPPlayer, type DrawerSide } from './WMPPlayer';
import { WMPSkinPicker } from './WMPSkinPicker';
import { WMPSkinStage } from './WMPSkinStage';
import { adjustSlider } from './WMPSlider';
import { focusPlay, isPointerFocus } from './playerFocus';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import { useAudioManager } from '@/hooks/useAudioManager';
import { useEventListener, useMountEffect } from '@/hooks';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import { useSpatialNavigation, type SpatialDirection } from '@/hooks/useSpatialNavigation';
import { centreIn, keepReachable, readViewport, standIn } from '@/utils/windowUtils';
import styles from './GlobalWMPPlayer.module.css';

const WMPSkinGallery = dynamic(() => import('./WMPSkinGallery'), { ssr: false });

/** What a press is for, when it is not for dragging the window. */
const NOT_A_HANDLE = 'button, input, iframe, [data-no-drag]';

/**
 * GlobalWMPPlayer Component
 *
 * Floating draggable Windows Media Player window that persists across routes.
 * Renders via React Portal to prevent re-renders and maintain independent z-index layer.
 *
 * Features:
 * - Draggable by mouse, pen or finger, and never out of reach
 * - Minimize/restore functionality
 * - Close button (pauses music per user preference)
 * - Position persistence via context/localStorage
 * - Portal rendering for global availability
 * - Escape and B close it, and focus goes back to where it was
 */
const GlobalWMPPlayer = memo(function GlobalWMPPlayer() {
  const {
    isVisible,
    isMinimized,
    position,
    isLoading,
    hidePlayer,
    minimize,
    restore,
    setPosition,
    currentPlaylist,
    skin,
    playerRef: contextPlayerRef,
  } = useWMPPlayerContext();

  const { playSound } = useAudioManager();

  const [isDragging, setIsDragging] = useState(false);
  const [viewport, setViewport] = useState(readViewport);
  /** The skin on screen. The one that was picked can still be on its way. */
  const [shownSkin, setShownSkin] = useState(skin);
  /** The drawer the window has moved aside for, on a screen too narrow to show it. */
  const [shownDrawer, setShownDrawer] = useState<DrawerSide | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  /** On stage, trying on skins. */
  const [isDressing, setIsDressing] = useState(false);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

  // Spatial-navigation root: spans the window AND the minimized chip, so
  // gamepad focus still has somewhere to land while the window is hidden.
  const overlayRef = useRef<HTMLDivElement>(null);
  /** The pointer holding the window, and where on the window it took hold. */
  const gripRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  /** Opens the wardrobe, and has the focus again when that closes. */
  const moreRef = useRef<HTMLButtonElement>(null);
  /** What had focus before the minimised chip. */
  const beforeChipRef = useRef<HTMLElement | null>(null);
  const internalPlayerRef = useRef<{ pause: () => void; play: () => void } | null>(null);

  // effect:audited — planned ref sync for external playback control via context.
  // `internalPlayerRef` is not yet wired through to WMPPlayer's audio element,
  // so this is a no-op today, but the plumbing is kept so context consumers can
  // pause/play once WMPPlayer forwards a handle.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    contextPlayerRef.current = internalPlayerRef.current;
  }, [contextPlayerRef]);

  // Set up portal container
  useMountEffect(() => {
    const container = document.createElement('div');
    container.id = 'wmp-player-portal';
    container.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      z-index: 998;
      pointer-events: none;
    `;

    document.body.appendChild(container);
    setPortalContainer(container);

    return () => {
      if (document.body.contains(container)) {
        document.body.removeChild(container);
      }
    };
  });

  useEventListener(typeof window === 'undefined' ? null : window, 'resize', () =>
    setViewport(readViewport()),
  );

  // The drawers close with the player.
  if (!isVisible && shownDrawer) setShownDrawer(null);
  // So does the wardrobe, and it has no use for a minimised one.
  if (isDressing && (!isVisible || isMinimized)) setIsDressing(false);

  // Worked out on every render rather than corrected afterwards, so no resize or
  // saved position can leave the window out of reach.
  const place = keepReachable(position ?? centreIn(shownSkin, viewport), shownSkin.body, viewport);
  if (shownDrawer === 'left') place.x = Math.max(place.x, 0);
  if (shownDrawer === 'right') place.x = Math.min(place.x, viewport.width - shownSkin.width);

  // On stage it stands left of the wardrobe, as large as that leaves room for.
  const stand = isDressing ? standIn(shownSkin.body, viewport) : null;
  const { x, y } = stand ?? place;

  const { moveFocus } = useSpatialNavigation({ containerRef: overlayRef, enabled: isVisible });

  // Left and right move a slider; up and down leave it.
  const move = (direction: SpatialDirection) => {
    const active = document.activeElement;
    if (!overlayRef.current?.contains(active) && focusPlay(overlayRef.current)) return true;
    if (direction === 'left' && adjustSlider(active, -1)) return true;
    if (direction === 'right' && adjustSlider(active, 1)) return true;
    return moveFocus(direction);
  };

  // Minimised, it is a chip in the corner: the page behind it has the input.
  const isOpen = isVisible && !isMinimized;

  useGamepadScope({
    id: 'wmp-player',
    enabled: isOpen,
    restoreFocusOnPop: true,
    handlers: {
      up: () => move('up'),
      down: () => move('down'),
      left: () => move('left'),
      right: () => move('right'),
      back: hidePlayer,
    },
  });

  const takeFocus = () => {
    if (!isOpen || isPointerFocus()) return;
    // Nor from the skin gallery, which is beside the overlay.
    if (portalContainer?.contains(document.activeElement)) return;
    focusPlay(overlayRef.current);
  };

  // effect:audited — restoring the window. After useGamepadScope on purpose: the
  // scope has to note where focus came from before it moves. On first opening
  // there is no skin to focus yet, and WMPPlayer's onReady does this instead.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(takeFocus, [isOpen]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (gripRef.current || isDressing || event.button !== 0) return;
    if ((event.target as Element).closest(NOT_A_HANDLE)) return;

    // Captured, so the drag goes on when the pointer outruns the window.
    event.currentTarget.setPointerCapture(event.pointerId);
    gripRef.current = {
      pointerId: event.pointerId,
      x: event.clientX - place.x,
      y: event.clientY - place.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent) => {
    const grip = gripRef.current;
    if (grip?.pointerId !== event.pointerId) return;

    const target = { x: event.clientX - grip.x, y: event.clientY - grip.y };
    setPosition(keepReachable(target, shownSkin.body, viewport));
    // From here on it is where it was put, drawer or not.
    setShownDrawer(null);
  };

  const handlePointerEnd = (event: React.PointerEvent) => {
    if (gripRef.current?.pointerId !== event.pointerId) return;
    gripRef.current = null;
    setIsDragging(false);
  };

  // The chip disappears when used, so its focus goes back first.
  const leaveChip = (action: () => void) => () => {
    beforeChipRef.current?.focus({ preventScroll: true });
    action();
  };

  // Its button is hidden on stage, and cannot be focused before it shows again.
  const leaveStage = () => {
    flushSync(() => setIsDressing(false));
    moreRef.current?.focus({ preventScroll: true });
  };

  // Control handler for empty state
  const handleClose = () => {
    playSound('click');
    hidePlayer();
  };

  // Don't render if loading, not visible, or no portal container
  if (isLoading || !isVisible || !portalContainer) return null;

  const content = (
    <div className={styles.overlay} ref={overlayRef}>
      {currentPlaylist.length > 0 ? (
        <>
          {stand && <WMPSkinStage spot={stand.spot} floor={stand.floor} isWaiting={isWaiting} />}
          {/*
           * The skin stays mounted while minimized — its audio element and
           * the Spotify embed iframe live inside it, so unmounting would cut
           * playback. display:none hides it; the chip below restores it.
           */}
          {/* Window dragging is a pointer-only affordance — repositioning a
              floating window has no keyboard equivalent to lose. */}
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
          <div
            className={`${styles.playerWindow} ${isDragging ? styles.dragging : ''} ${
              isMinimized ? styles.playerWindowMinimized : ''
            }`}
            style={{
              translate: `${x}px ${y}px`,
              scale: stand?.scale,
              transformOrigin: stand ? 'top left' : undefined,
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onLostPointerCapture={handlePointerEnd}
          >
            <WMPPlayer
              skin={skin}
              playlist={currentPlaylist}
              autoPlay={false}
              onClose={hidePlayer}
              onMinimize={minimize}
              onReady={(ready) => {
                setShownSkin(ready);
                takeFocus();
              }}
              onWaiting={setIsWaiting}
              onDrawerChange={setShownDrawer}
            />
          </div>

          {/*
           * Docked above the window rather than nested inside it: the window
           * is the drag surface, so a control living in it would start a drag
           * on mousedown, and its drop-shadow filter reads the skin's alpha
           * silhouette which the picker is not part of.
           */}
          {!isMinimized && (
            <div
              className={`${styles.skinPickerDock} ${isDressing ? styles.offStage : ''}`}
              style={{
                translate: `${Math.max(place.x, 8)}px ${Math.max(place.y - 36, 8)}px`,
              }}
            >
              <WMPSkinPicker onMore={() => setIsDressing(true)} moreRef={moreRef} />
            </div>
          )}
          {isMinimized && (
            <div
              className={styles.minimizedBar}
              onFocus={({ currentTarget, relatedTarget }) => {
                if (currentTarget.contains(relatedTarget)) return;
                beforeChipRef.current = relatedTarget as HTMLElement | null;
              }}
            >
              <Button
                variant="ghost"
                size="sm"
                onClick={leaveChip(restore)}
                aria-label="Restore player"
              >
                ♪ Windows Media Player
              </Button>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                icon={<span aria-hidden="true">✕</span>}
                aria-label="Close player"
                onClick={leaveChip(hidePlayer)}
              />
            </div>
          )}
        </>
      ) : (
        <div className={styles.emptyWindow}>
          <div className={styles.emptyState}>
            <p className={styles.emptyText}>Nothing queued up yet</p>
            <p className={styles.emptyHint}>
              Open Music to load the default catalog, or pick something from My Playlists.
            </p>
            <button onClick={handleClose} className={styles.closeEmpty}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // Beside the overlay, not in it: the player's own controls are another scope.
  return createPortal(
    <>
      {content}
      {isDressing && <WMPSkinGallery onClose={leaveStage} />}
    </>,
    portalContainer,
  );
});

export default GlobalWMPPlayer;
