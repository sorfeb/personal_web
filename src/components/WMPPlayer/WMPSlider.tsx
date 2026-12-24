/**
 * WMP Slider - The skin's artwork, with a real range input over seek and volume
 */

'use client';

import type { CSSProperties, KeyboardEvent } from 'react';
import type { SkinElement, SkinAssets, WMPPlayerState } from '@/types/wmp';
import { formatTime } from '@/lib/wmp/playerModel';
import styles from './WMPSlider.module.css';

interface WMPSliderProps {
  element: SkinElement;
  assets: SkinAssets;
  left: number;
  top: number;
  playerState: WMPPlayerState;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
}

/** One press of an arrow, in seconds or percent. The slider's own step is 1. */
const ARROW_STEP = 5;

const ARROW_SIGNS: Partial<Record<string, 1 | -1>> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
};

/** Move a slider one arrow press. @returns whether `element` was a slider at all. */
export const adjustSlider = (element: Element | null, sign: 1 | -1): boolean => {
  if (!(element instanceof HTMLInputElement) || element.type !== 'range') return false;
  if (sign === 1) element.stepUp(ARROW_STEP);
  else element.stepDown(ARROW_STEP);
  // Changing a value from script is silent, and React listens for this event.
  element.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
};

const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
  const sign = ARROW_SIGNS[event.key];
  if (!sign || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  adjustSlider(event.currentTarget, sign);
};

const valueOf = (role: string, state: WMPPlayerState): number => {
  if (role === 'seek') return state.currentTime;
  if (role === 'volume') return state.volume;
  if (role === 'balance') return state.balance;
  return state.eq.gains[Number(/^eq(\d+)$/.exec(role)?.[1]) - 1] ?? 0;
};

export function WMPSlider({
  element,
  assets,
  left,
  top,
  playerState,
  onSeek,
  onVolumeChange,
}: WMPSliderProps) {
  // `<seekslider>` says what it is by its tag, a plain `<slider>` by its id.
  const role = element.role ?? element.id?.toLowerCase() ?? '';
  const value = valueOf(role, playerState);
  const min = typeof element.min === 'number' ? element.min : 0;
  const max =
    role === 'seek'
      ? Math.floor(playerState.duration || 0)
      : typeof element.max === 'number'
        ? element.max
        : 100;

  const imageOf = (file?: string) => (file ? assets.images.get(file) : undefined);
  const track = imageOf(element.images?.background);
  const fill = imageOf(element.images?.foreground);
  const thumb = imageOf(element.images?.thumb);
  const thumbHover = imageOf(element.images?.thumbHover) ?? thumb;
  const thumbDown = imageOf(element.images?.thumbDown) ?? thumb;

  const width = element.dimensions?.width ?? track?.width ?? 100;
  const height = element.dimensions?.height ?? track?.height ?? 20;
  const isVertical = element.direction === 'vertical';

  // The middle of the thumb travels between the two borders.
  const border = element.borderSize ?? 0;
  const ratio = max > min ? Math.min(Math.max((value - min) / (max - min), 0), 1) : 0;
  const travel = (isVertical ? height : width) - border * 2;
  const middle = border + (isVertical ? 1 - ratio : ratio) * travel;

  // Balance and the equalizer change nothing you can hear, so they stay a picture.
  const input =
    role === 'seek'
      ? {
          label: 'Seek',
          text: `${formatTime(value)} of ${formatTime(playerState.duration)}`,
          onChange: onSeek,
        }
      : role === 'volume'
        ? { label: 'Volume', text: `${Math.round(value)}%`, onChange: onVolumeChange }
        : null;

  return (
    <div
      className={styles.slider}
      style={{ left, top, width, height, '--layer': element.position.zIndex ?? 0 } as CSSProperties}
    >
      {input && (
        <input
          type="range"
          className={styles.input}
          // Twice the border, so a click lands where the artwork's thumb goes.
          style={{ '--thumb-width': `${border * 2}px` } as CSSProperties}
          data-control={role}
          aria-label={input.label}
          aria-valuetext={input.text}
          title={input.label}
          min={min}
          max={max}
          value={Math.floor(value)}
          onChange={(event) => input.onChange(Number(event.target.value))}
          onKeyDown={handleKeyDown}
        />
      )}

      <div
        className={styles.art}
        style={{
          backgroundImage: track && `url(${track.url})`,
          backgroundRepeat: element.tiled ? 'repeat' : 'no-repeat',
        }}
      >
        {fill && !isVertical && (
          <div
            className={styles.fill}
            style={{ backgroundImage: `url(${fill.url})`, width: middle }}
          />
        )}
        {thumb && (
          <div
            className={styles.thumb}
            style={
              {
                left: isVertical ? 0 : middle - thumb.width / 2,
                top: isVertical ? middle - thumb.height / 2 : 0,
                width: thumb.width,
                height: thumb.height,
                '--art': `url(${thumb.url})`,
                '--art-hover': `url(${thumbHover?.url})`,
                '--art-down': `url(${thumbDown?.url})`,
              } as CSSProperties
            }
          />
        )}
      </div>
    </div>
  );
}
