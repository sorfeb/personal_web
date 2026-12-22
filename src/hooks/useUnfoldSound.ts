import { useEffect } from 'react';
import { useAudioManager } from './useAudioManager';

/** Plays the unfold sound each time the stack deals out a new blade's cards. */
export const useUnfoldSound = (activeIndex: number, enabled: boolean): void => {
  const { playSound } = useAudioManager();

  useEffect(() => {
    if (enabled) playSound('unfold');
  }, [activeIndex, enabled, playSound]);
};
