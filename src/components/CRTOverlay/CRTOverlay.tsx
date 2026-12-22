'use client';

import React from 'react';
import { useCRTFilter } from '../../context/CRTFilterContext';
import styles from './CRTOverlay.module.css';

/**
 * CRTOverlay Component
 *
 * Renders the retro CRT (Cathode Ray Tube) screen effects on top of all content.
 * This includes:
 * - Scanline effect (horizontal lines)
 * - RGB chromatic aberration
 * - Flicker animation
 *
 * The overlay sits above all content with pointer-events disabled,
 * ensuring it doesn't interfere with user interactions.
 *
 * Can be toggled on/off via CRTFilterContext.
 */

const CRTOverlay: React.FC = () => {
  const { isEnabled } = useCRTFilter();

  if (!isEnabled) return null;

  return (
    <>
      <div className={styles.flickerOverlay} aria-hidden="true" />
      <div className={styles.scanlinesOverlay} aria-hidden="true" />
    </>
  );
};

export default CRTOverlay;
