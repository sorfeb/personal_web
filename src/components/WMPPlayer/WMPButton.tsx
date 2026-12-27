/**
 * WMP Button - Renders buttons and buttongroups as real buttons over the artwork
 */

'use client';

import type { CSSProperties } from 'react';
import type { SkinElement, SkinAssets, ClickableRegion } from '@/types/wmp';
import { evaluateModelCondition } from '@/lib/wmp/expression';
import { useAudioManager } from '@/hooks/useAudioManager';
import styles from './WMPButton.module.css';

/** What a button outside any buttongroup does. */
export interface SkinControl {
  /** Overrides the skin's own tooltip. */
  label?: string;
  onPress: () => void;
}

interface WMPButtonProps {
  element: SkinElement;
  assets: SkinAssets;
  clickRegions?: ClickableRegion[];
  /** Keyed by `element.id` first, then by `element.command`: most have no id. */
  topLevelControls: Map<string, SkinControl>;
  playerModel: Record<string, unknown>;
  left: number;
  top: number;
  /** Not showing, but still there, so that focus can be handed on from it. */
  isHidden: boolean;
  /** A picture whose outline cuts this one. */
  stencil?: string;
}

/** The skins name these in script, which we do not run. */
const LABELS: Record<string, string> = {
  playelement: 'Play',
  pausebutton: 'Pause',
  playpause: 'Play or pause',
  stopelement: 'Stop',
  nextelement: 'Next',
  prevelement: 'Previous',
  mute: 'Mute',
  minimize: 'Minimize',
  close: 'Close',
  returnToMediaCenter: 'Return to Full Mode',
};

/** Which entry of `topLevelControls` an element answers to, if any. */
const controlNameOf = (element: SkinElement, controls: Map<string, SkinControl>) =>
  [element.id, element.command].find((name) => name !== undefined && controls.has(name));

export function WMPButton({
  element,
  assets,
  clickRegions,
  topLevelControls,
  playerModel,
  left,
  top,
  isHidden,
  stencil,
}: WMPButtonProps) {
  const { playSound } = useAudioManager();

  const imageOf = (file?: string) => (file ? assets.images.get(file) : undefined);
  const face = imageOf(element.images?.default);
  const hover = imageOf(element.images?.hover) ?? face;
  const down = imageOf(element.images?.down) ?? face;
  // The stylesheet picks one of these, so no state is needed to follow the pointer.
  const art = face && {
    '--art': `url(${face.url})`,
    '--art-hover': `url(${hover?.url})`,
    '--art-down': `url(${down?.url})`,
  };

  const box = {
    ...art,
    left,
    top,
    width: element.dimensions?.width ?? face?.width ?? 0,
    height: element.dimensions?.height ?? face?.height ?? 0,
    zIndex: element.position.zIndex,
    visibility: isHidden ? 'hidden' : undefined,
    maskImage: stencil && `url(${stencil})`,
    maskRepeat: stencil && 'no-repeat',
  } as CSSProperties;

  const name = controlNameOf(element, topLevelControls);
  const control = name === undefined ? undefined : topLevelControls.get(name);

  if (control && name !== undefined) {
    const label = control.label ?? element.toolTip ?? LABELS[name];
    return (
      // oxlint-disable-next-line personal-web/use-ui-button -- drawn by the skin's bitmaps
      <button
        type="button"
        data-part="wmp-button"
        className={`${styles.button} ${styles.control}`}
        style={box}
        data-control={name}
        aria-label={label}
        title={label}
        onClick={control.onPress}
        onMouseEnter={() => playSound('hover')}
      />
    );
  }

  /*
   * A group is one picture of several buttons. Each working one is a button of
   * its own shape on top; the dead ones stay part of the picture.
   */
  return (
    <div data-part="wmp-button" className={styles.button} style={box}>
      {clickRegions?.map((region) => {
        if (!region.onClick || !region.bounds) return null;
        const { x, y, width, height } = region.bounds;
        const label = region.toolTip ?? LABELS[region.control ?? ''];
        const shape: CSSProperties = {
          clipPath: region.outline,
          backgroundPosition: `${-x}px ${-y}px`,
        };
        const place: CSSProperties = {
          left: x,
          top: y,
          width,
          height,
          visibility:
            evaluateModelCondition(region.tabStop, playerModel) === false ? 'hidden' : undefined,
        };

        return (
          <div key={region.id} data-part="wmp-region" className={styles.region} style={place}>
            {/* oxlint-disable-next-line personal-web/use-ui-button -- a piece of the skin's bitmap */}
            <button
              type="button"
              className={styles.piece}
              style={shape}
              data-control={region.control}
              aria-label={label}
              title={label}
              onClick={region.onClick}
              onMouseEnter={() => playSound('hover')}
            />
            {/* The clip that gives the button its shape would cut its own ring off. */}
            <span className={styles.ring} aria-hidden="true">
              <span className={styles.piece} style={shape} />
            </span>
          </div>
        );
      })}
    </div>
  );
}
