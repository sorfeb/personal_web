'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import { useMotionReduced } from '@/hooks/useMotionReduced';

/**
 * Makes the framer-motion elements inside it follow the visitor's choice.
 *
 * Wrap a click-opened surface in it, never the page: it brings framer-motion
 * along. An element keeps the setting it mounted with, so one that stays on
 * screen while the choice changes picks its own opacity-only states instead.
 * ProfileModal has both kinds.
 */
const MotionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <MotionConfig reducedMotion={useMotionReduced() ? 'always' : 'never'}>{children}</MotionConfig>
);

export default MotionProvider;
