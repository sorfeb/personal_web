import type { CSSProperties } from 'react';
import styles from './WMPSkinStage.module.css';

interface WMPSkinStageProps {
  /** The middle of whoever stands on it, and how wide they are, in pixels. */
  spot: { x: number; width: number };
  /** Where their feet are. */
  floor: number;
  /** A skin was picked and is on its way. */
  isWaiting: boolean;
}

/**
 * What the player stands on while it tries on skins: the avatar editor's
 * horizon, with its beam of light on whoever is being dressed.
 */
export const WMPSkinStage = ({ spot, floor, isWaiting }: WMPSkinStageProps) => (
  <div
    className={styles.stage}
    style={
      {
        '--spot-x': `${spot.x}px`,
        '--spot-width': `${spot.width}px`,
        '--floor': `${floor}px`,
      } as CSSProperties
    }
    data-waiting={isWaiting || undefined}
    aria-hidden="true"
  >
    <div className={styles.beam} />
    <div className={styles.shadow} />
  </div>
);
