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
  // Tagged with its blade, so switching blades resets it without an effect.
  const [position, setPosition] = useState({ blade: activeIndex, card: 0 });
  const currentCardIndex = position.blade === activeIndex ? position.card : 0;

  const canNavigateLeft = currentCardIndex > 0;
  const canNavigateRight = currentCardIndex < totalCards - 1;

  const navigateLeft = useCallback(() => {
    if (!canNavigateLeft) return;
    playSound('panelLeft');
    setPosition({ blade: activeIndex, card: currentCardIndex - 1 });
  }, [activeIndex, canNavigateLeft, currentCardIndex, playSound]);

  const navigateRight = useCallback(() => {
    if (!canNavigateRight) return;
    playSound('panel');
    setPosition({ blade: activeIndex, card: currentCardIndex + 1 });
  }, [activeIndex, canNavigateRight, currentCardIndex, playSound]);

  return { currentCardIndex, navigateLeft, navigateRight, canNavigateLeft, canNavigateRight };
};
