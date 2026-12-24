import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useGamepadContext } from '@/context/GamepadContext';
import type { GamepadIntentHandlers } from '@/types/gamepad';

interface UseGamepadScopeProps {
  /** Stable identifier — used for debugging and stack bookkeeping. */
  id: string;
  /** Intents this scope understands. May be re-created every render. */
  handlers: GamepadIntentHandlers;
  /** The region this scope covers, for the right stick to scroll. */
  containerRef?: RefObject<HTMLElement | null>;
  /** Skip registration entirely (e.g. the mobile layout). */
  enabled?: boolean;
  /**
   * This scope is a whole screen, not something opened on top of one. Screens
   * always sit below overlays, whichever mounted last.
   */
  isScreen?: boolean;
  /**
   * Hand focus back to whatever held it when this scope was pushed. Modals want
   * this; a long-lived page scope does not.
   */
  restoreFocusOnPop?: boolean;
}

/**
 * Register a scope on the input router's stack for as long as this component is
 * mounted. Only the topmost scope receives intents.
 *
 * Handlers are read through a ref, so a component that re-creates its callbacks
 * on every render does not churn the stack — which would otherwise reorder it
 * and hand control to the wrong scope.
 *
 * @example
 * ```tsx
 * useGamepadScope({
 *   id: 'dashboard',
 *   enabled: !isMobile,
 *   handlers: { left: navigateLeft, right: navigateRight },
 * });
 * ```
 */
export const useGamepadScope = ({
  id,
  handlers,
  containerRef,
  enabled = true,
  isScreen = false,
  restoreFocusOnPop = false,
}: UseGamepadScopeProps) => {
  const { registerScope } = useGamepadContext();

  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const getHandlers = useCallback(() => handlersRef.current, []);

  const getContainer = useCallback(() => containerRef?.current ?? null, [containerRef]);

  useEffect(() => {
    if (!enabled) return;
    return registerScope({ id, getHandlers, getContainer, isScreen, restoreFocusOnPop });
  }, [enabled, id, isScreen, restoreFocusOnPop, registerScope, getHandlers, getContainer]);
};
