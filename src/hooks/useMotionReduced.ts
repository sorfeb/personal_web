import { useSyncExternalStore } from 'react';
import { isMotionReduced } from '@/lib/motion';

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-motion'] });
  return () => observer.disconnect();
};

/**
 * Whether movement is off, following the visitor's choice as it changes.
 *
 * The server cannot know, so never choose markup from it: use it for behaviour,
 * and let the stylesheet do the rest.
 */
export const useMotionReduced = (): boolean =>
  // The attribute is set before React starts, so hydration can already read it.
  useSyncExternalStore(subscribe, isMotionReduced, isMotionReduced);
