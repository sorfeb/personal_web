import { useCallback, useState } from 'react';
import { useAudioManager } from './useAudioManager';

interface UseCardNavigationProps {
  totalCards: number;
  /** The active blade. Each blade starts from its first card. */
  activeIndex: number;
}

/**
 * Which card in the stack is active. Only state lives here: the stylesheet
 * turns a card's distance from the active one into a position, so a resize
 * needs no JavaScript and a held direction can interrupt its own animation.
 */
export const useCardNavigation = ({ totalCards, activeIndex }: UseCardNavigationProps) => {
  const { playSound } = useAudioManager();
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  // Reset while rendering, so no frame shows the new blade at the old card.
  const [blade, setBlade] = useState(activeIndex);
  if (blade !== activeIndex) {
    setBlade(activeIndex);
    setCurrentCardIndex(0);
  }

  const canNavigateLeft = currentCardIndex > 0;
  const canNavigateRight = currentCardIndex < totalCards - 1;

  const navigateLeft = useCallback(() => {
    if (!canNavigateLeft) return;
    playSound('panelLeft');
    setCurrentCardIndex(currentCardIndex - 1);
  }, [canNavigateLeft, currentCardIndex, playSound]);

  const navigateRight = useCallback(() => {
    if (!canNavigateRight) return;
    playSound('panel');
    setCurrentCardIndex(currentCardIndex + 1);
  }, [canNavigateRight, currentCardIndex, playSound]);

  return { currentCardIndex, navigateLeft, navigateRight, canNavigateLeft, canNavigateRight };
};
