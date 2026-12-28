import React from 'react';
import styles from './RingOfLight.module.css';

interface RingOfLightProps {
  /**
   * How many quarters glow red. The console lit three when it had broken down,
   * and all four when nothing was plugged into it.
   */
  red: 3 | 4;
}

/** Clockwise from the top right, which is the quarter that stayed dark. */
const QUARTERS = [0, 90, 180, 270];

/** The light around the console's power button, as it looked when something was wrong. */
const RingOfLight: React.FC<RingOfLightProps> = ({ red }) => (
  <svg viewBox="0 0 100 100" className={styles.ring} aria-hidden="true">
    <circle cx="50" cy="50" r="46" className={styles.bezel} />
    {QUARTERS.map((angle, i) => (
      <path
        key={angle}
        d="M56 14.5A36 36 0 0 1 85.5 44"
        transform={`rotate(${angle} 50 50)`}
        className={i >= QUARTERS.length - red ? styles.red : styles.dark}
      />
    ))}
    <circle cx="50" cy="50" r="24" className={styles.button} />
    <path d="M50 38v11M42.5 42.5a11 11 0 1 0 15 0" className={styles.power} />
  </svg>
);

export default RingOfLight;
