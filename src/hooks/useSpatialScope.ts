import type { RefObject } from 'react';
import type { GamepadIntentHandlers } from '@/types/gamepad';
import { useGamepadScope } from './useGamepadScope';
import { useSpatialNavigation } from './useSpatialNavigation';

interface UseSpatialScopeProps {
  id: string;
  /** The region the scope covers. Focus stays inside it. */
  containerRef: RefObject<HTMLElement | null>;
  /** Anything beyond the four directions, or a direction done differently. */
  handlers?: GamepadIntentHandlers;
  enabled?: boolean;
  isScreen?: boolean;
  restoreFocusOnPop?: boolean;
}

/**
 * A scope whose directions move focus around its container: what a page, a
 * dialog or a popover needs. Pass `back` to say what leaving means.
 */
export const useSpatialScope = ({
  id,
  containerRef,
  handlers,
  enabled,
  isScreen,
  restoreFocusOnPop,
}: UseSpatialScopeProps) => {
  const { moveFocus } = useSpatialNavigation({ containerRef, enabled });

  useGamepadScope({
    id,
    containerRef,
    enabled,
    isScreen,
    restoreFocusOnPop,
    handlers: {
      up: () => moveFocus('up'),
      down: () => moveFocus('down'),
      left: () => moveFocus('left'),
      right: () => moveFocus('right'),
      ...handlers,
    },
  });

  return { moveFocus };
};
