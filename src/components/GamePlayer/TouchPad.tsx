'use client';

import React, { memo, useRef } from 'react';
import type { ActionButton } from '@/data/gamesList';
import type { PadButton } from '@/lib/emulators/types';
import styles from './TouchPad.module.css';

type Direction = Exclude<PadButton, ActionButton>;

const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const FACE_BUTTONS = ['a', 'b', 'x', 'y'] as const;
const MENU_BUTTONS = ['l', 'select', 'start', 'r'] as const;

/** How far from the middle a finger must be, as a part of the pad's half width. */
const DEAD_ZONE = 0.2;

/** Two directions at once count when neither is less than this part of the other. */
const DIAGONAL = 0.45;

const directionsAt = (pad: HTMLElement, clientX: number, clientY: number): Direction[] => {
  const box = pad.getBoundingClientRect();
  const x = (clientX - box.left) / (box.width / 2) - 1;
  const y = (clientY - box.top) / (box.height / 2) - 1;
  if (Math.hypot(x, y) < DEAD_ZONE) return [];

  const directions: Direction[] = [];
  if (Math.abs(y) > Math.abs(x) * DIAGONAL) directions.push(y < 0 ? 'up' : 'down');
  if (Math.abs(x) > Math.abs(y) * DIAGONAL) directions.push(x < 0 ? 'left' : 'right');
  return directions;
};

interface TouchPadProps {
  actions: Partial<Record<ActionButton, string>>;
  /** False before and after a game, when there is nothing to press. */
  isActive: boolean;
  onPress: (button: PadButton, down: boolean) => void;
}

/**
 * A controller for fingers. The stylesheet shows it where a finger is the main
 * pointer, and the player's grid puts its three parts around the television.
 *
 * Pointer events rather than clicks: a game needs to know how long a button is held,
 * and that two are held at once.
 */
const TouchPad = memo<TouchPadProps>(({ actions, isActive, onPress }) => {
  const heldRef = useRef<readonly Direction[]>([]);

  /** Follows a finger that slides from one direction to the next without lifting. */
  const steer = (pad: HTMLElement, next: readonly Direction[]) => {
    for (const direction of DIRECTIONS) {
      const down = next.includes(direction);
      if (heldRef.current.includes(direction) !== down) onPress(direction, down);
    }
    heldRef.current = next;
    pad.dataset.held = next.join(' ');
  };

  const renderButton = (button: ActionButton) => {
    const action = actions[button];
    if (!action) return null;

    return (
      // oxlint-disable-next-line personal-web/use-ui-button -- held like a controller's, not clicked
      <button
        key={button}
        type="button"
        className={styles.button}
        data-button={button}
        aria-label={action}
        disabled={!isActive}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          onPress(button, true);
        }}
        onLostPointerCapture={() => onPress(button, false)}
        onContextMenu={(event) => event.preventDefault()}
      >
        {action}
      </button>
    );
  };

  return (
    <>
      <div
        className={styles.dpad}
        role="group"
        aria-label="Directions"
        aria-disabled={!isActive}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          steer(
            event.currentTarget,
            directionsAt(event.currentTarget, event.clientX, event.clientY),
          );
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          steer(
            event.currentTarget,
            directionsAt(event.currentTarget, event.clientX, event.clientY),
          );
        }}
        onLostPointerCapture={(event) => steer(event.currentTarget, [])}
      >
        {DIRECTIONS.map((direction) => (
          <span key={direction} className={styles.arrow} data-direction={direction} />
        ))}
      </div>
      <div className={styles.face}>{FACE_BUTTONS.map(renderButton)}</div>
      <div className={styles.menu}>{MENU_BUTTONS.map(renderButton)}</div>
    </>
  );
});

TouchPad.displayName = 'TouchPad';

export default TouchPad;
