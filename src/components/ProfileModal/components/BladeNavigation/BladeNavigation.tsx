'use client';

import React, { useState, useCallback, useImperativeHandle, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAudioManager } from '../../../../hooks/useAudioManager';
import { useMotionReduced } from '../../../../hooks/useMotionReduced';
import MotionProvider from '../../../Providers/MotionProvider';
import BladeTab from '../BladeTab';
import type { BladeNavigationProps } from '../../types';
import styles from './BladeNavigation.module.css';
import modalStyles from '../../ProfileModal.module.css';

// Content animation variants
const contentVariants = {
  enter: (dir: 'left' | 'right') => ({
    x: dir === 'right' ? 100 : -100,
    opacity: 0,
    scale: 0.95,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (dir: 'left' | 'right') => ({
    x: dir === 'right' ? -100 : 100,
    opacity: 0,
    scale: 0.95,
  }),
};

// Reduced motion.
const fadeVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
};

const BladeNavigation = memo<BladeNavigationProps>(
  ({ ref, pages, activePageId, onPageChange, panelRef }) => {
    const { playSound } = useAudioManager();
    const reduceMotion = useMotionReduced();
    const [direction, setDirection] = useState<'left' | 'right'>('right');

    const activeIndex = pages.findIndex((page) => page.id === activePageId);
    const activePage = pages[activeIndex];

    const navigateToPage = useCallback(
      (newIndex: number) => {
        if (newIndex === activeIndex) return;
        setDirection(newIndex < activeIndex ? 'left' : 'right');
        playSound('navigation');
        onPageChange(pages[newIndex].id);
        // A side blade disappears once its page is open, which would drop focus.
        panelRef.current?.focus({ preventScroll: true });
      },
      [pages, activeIndex, playSound, onPageChange, panelRef],
    );

    // The blades have ends: with none left on that side, there is nowhere to go.
    useImperativeHandle(ref, () => ({
      step: (delta) => {
        if (pages[activeIndex + delta]) navigateToPage(activeIndex + delta);
      },
    }));

    return (
      <div className={styles.bladeContainer}>
        <nav className={styles.blades} aria-label="Guide pages">
          {pages.map((page, index) => (
            <BladeTab
              key={page.id}
              page={page}
              side={index === activeIndex ? 'current' : index < activeIndex ? 'left' : 'right'}
              depth={Math.max(Math.abs(index - activeIndex) - 1, 0)}
              onClick={() => navigateToPage(index)}
            />
          ))}
        </nav>

        {/* Focusable so opening a page can move focus into it. The wheel stops here
            because the page behind blocks it document-wide. */}
        <section
          ref={panelRef}
          tabIndex={-1}
          aria-label={activePage.label}
          className={`${modalStyles.modal} ${styles.panel}`}
          onWheel={(e) => e.stopPropagation()}
        >
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activePage.id}
              className={styles.contentWrapper}
              custom={direction}
              variants={reduceMotion ? fadeVariants : contentVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: 0.35,
                ease: [0.25, 0.8, 0.25, 1],
              }}
            >
              <MotionProvider>
                <div className={styles.content}>{activePage.content}</div>
              </MotionProvider>
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    );
  },
);

BladeNavigation.displayName = 'BladeNavigation';

export default BladeNavigation;
