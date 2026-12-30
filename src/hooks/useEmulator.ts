import { useCallback, useEffect, useRef, useState } from 'react';
import { useGamepadContext } from '@/context/GamepadContext';
import { GAMEPAD_AXIS, GAMEPAD_BUTTON, GAMEPAD_TIMING } from '@/constants/gamepadMap';
import type { Game } from '@/data/gamesList';
import { startEmulator } from '@/lib/emulators';
import {
  PAD_BUTTONS,
  type Emulator,
  type EmulatorStatus,
  type PadButton,
} from '@/lib/emulators/types';
import type { GamepadSnapshot } from '@/types/gamepad';

/** Long enough that a panicked tap never ends a game. */
const QUIT_HOLD_MS = 800;

/** Buttons report how far they are pressed; past this they are down. */
const PRESSED = 0.5;

/** B is not here: it is the button that powers the set off. */
const PAD_INDEX: Partial<Record<PadButton, number>> = {
  up: GAMEPAD_BUTTON.DPAD_UP,
  down: GAMEPAD_BUTTON.DPAD_DOWN,
  left: GAMEPAD_BUTTON.DPAD_LEFT,
  right: GAMEPAD_BUTTON.DPAD_RIGHT,
  a: GAMEPAD_BUTTON.A,
  x: GAMEPAD_BUTTON.X,
  y: GAMEPAD_BUTTON.Y,
  start: GAMEPAD_BUTTON.START,
  select: GAMEPAD_BUTTON.BACK,
};

const isDown = ({ buttons, axes }: GamepadSnapshot, button: PadButton) => {
  const { DEADZONE } = GAMEPAD_TIMING;
  const x = axes[GAMEPAD_AXIS.LEFT_X] ?? 0;
  const y = axes[GAMEPAD_AXIS.LEFT_Y] ?? 0;
  if (button === 'up' && y < -DEADZONE) return true;
  if (button === 'down' && y > DEADZONE) return true;
  if (button === 'left' && x < -DEADZONE) return true;
  if (button === 'right' && x > DEADZONE) return true;
  const index = PAD_INDEX[button];
  return index !== undefined && (buttons[index] ?? 0) > PRESSED;
};

interface UseEmulatorProps {
  game: Game;
  /** The game starts when this turns true, and stops when it turns false. */
  enabled: boolean;
  /** 0 to 1. */
  volume: number;
  /** Fires once when the player holds B. */
  onQuitRequest: () => void;
}

/**
 * Runs a game in the element that `screenRef` is put on, and plays it with the
 * controller. `press` is for buttons on the screen.
 *
 * The controller is read frame by frame rather than through the input router, whose
 * auto-repeat is right for menus and wrong for games. Only changes are passed on.
 */
export const useEmulator = ({ game, enabled, volume, onQuitRequest }: UseEmulatorProps) => {
  const screenRef = useRef<HTMLDivElement | null>(null);
  const emulatorRef = useRef<Emulator | null>(null);
  const [status, setStatus] = useState<EmulatorStatus>('booting');
  const { subscribeToFrames } = useGamepadContext();

  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const onQuitRef = useRef(onQuitRequest);
  onQuitRef.current = onQuitRequest;

  useEffect(() => {
    const screen = screenRef.current;
    if (!enabled || !screen) return;

    let isCurrent = true;
    void startEmulator({
      game,
      screen,
      volume: volumeRef.current,
      onStatus: (next) => isCurrent && setStatus(next),
    }).then((emulator) => {
      // The player may have left while the emulator was loading.
      if (isCurrent) emulatorRef.current = emulator;
      else emulator.stop();
    });

    return () => {
      isCurrent = false;
      emulatorRef.current?.stop();
      emulatorRef.current = null;
    };
  }, [enabled, game]);

  useEffect(() => {
    emulatorRef.current?.setVolume(volume);
  }, [volume]);

  const press = useCallback((button: PadButton, down: boolean) => {
    emulatorRef.current?.press(button, down);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const held = new Set<PadButton>();
    let quitHeldSince: number | null = null;
    let quitFired = false;

    const unsubscribe = subscribeToFrames((snapshot) => {
      if (!snapshot.connected) return;

      for (const button of PAD_BUTTONS) {
        const down = isDown(snapshot, button);
        if (held.has(button) === down) continue;
        if (down) held.add(button);
        else held.delete(button);
        press(button, down);
      }

      // A tap of B does nothing: the page's scope swallows its 'back' intent.
      if ((snapshot.buttons[GAMEPAD_BUTTON.B] ?? 0) > PRESSED) {
        quitHeldSince ??= performance.now();
        if (!quitFired && performance.now() - quitHeldSince >= QUIT_HOLD_MS) {
          quitFired = true;
          onQuitRef.current();
        }
      } else {
        quitHeldSince = null;
        quitFired = false;
      }
    });

    return () => {
      // Or the player runs into a wall forever.
      held.forEach((button) => press(button, false));
      unsubscribe();
    };
  }, [enabled, press, subscribeToFrames]);

  return { screenRef, status: enabled ? status : ('off' as const), press };
};
