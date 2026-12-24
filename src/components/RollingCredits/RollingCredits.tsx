'use client';

import React, { useRef, useState } from 'react';
import { useNavigationSound } from '@/hooks/useNavigationSound';
import { useSpatialScope } from '@/hooks/useSpatialScope';
import styles from './RollingCredits.module.css';

interface RollingCreditsProps {
  title: string;
  items: string[];
}

/** Mirrors --duration-fast, which times the fade in the stylesheet. */
const EXIT_MS = 200;

/** Full-screen film credits. Shared by /credits-assets and /credits-tech. */
const RollingCredits: React.FC<RollingCreditsProps> = ({ title, items }) => {
  const { navigateWithSound } = useNavigationSound();
  const [isExiting, setIsExiting] = useState(false);
  const screenRef = useRef<HTMLDivElement>(null);

  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => navigateWithSound('/', 'back'), EXIT_MS);
  };

  useSpatialScope({
    id: 'credits',
    containerRef: screenRef,
    isScreen: true,
    enabled: !isExiting,
    handlers: { back: handleClose },
  });

  return (
    <div ref={screenRef} className={styles.screen} data-exiting={isExiting || undefined}>
      <button
        type="button"
        className={styles.closeButton}
        onClick={handleClose}
        aria-label="Close credits"
      >
        <svg viewBox="0 0 24 24" className={styles.closeIcon} aria-hidden="true">
          <path
            d="M6 6L18 18M6 18L18 6"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div className={styles.roll}>
        <h2>{title}</h2>
        {items.map((item) => (
          <p key={item}>
            {/^https?:\/\//.test(item) ? (
              <a href={item} target="_blank" rel="noopener noreferrer">
                {item}
              </a>
            ) : (
              item
            )}
          </p>
        ))}
      </div>
    </div>
  );
};

export default RollingCredits;
