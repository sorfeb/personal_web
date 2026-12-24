/**
 * Gamepad input layer — shared vocabulary.
 *
 * The site is operated by mouse, touch, keyboard and gamepad. Rather than let
 * each of those grow its own listeners, hardware events are normalised into a
 * small set of **intents** and routed through a single scope stack. See
 * CLAUDE.md § Input & Navigation Model, and the design record in Linear.
 */

/**
 * A normalised navigation or action intent.
 *
 * Deliberately hardware-agnostic: `confirm` is A on a controller and Enter on a
 * keyboard, and a scope that handles `confirm` never needs to know which.
 */
export type GamepadIntent =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm'
  | 'back'
  | 'action'
  | 'alt'
  | 'pageLeft'
  | 'pageRight'
  | 'start'
  | 'select';

/**
 * Intents that repeat while held. Directional movement wants auto-repeat so a
 * held stick keeps scrolling; `confirm` must not, or one press activates a
 * control several times.
 */
export const REPEATABLE_INTENTS: readonly GamepadIntent[] = [
  'up',
  'down',
  'left',
  'right',
] as const;

/**
 * Handlers a scope may supply. Every intent is optional — a scope declares only
 * what it understands. Return `false` for "nothing happened here": a `confirm`
 * then clicks whatever holds focus, and a key keeps its browser default.
 */
export type GamepadIntentHandlers = Partial<Record<GamepadIntent, () => boolean | void>>;

/** Which device last produced input. Mirrored onto `<html data-input>`. */
export type InputMode = 'pointer' | 'gamepad';

/** A single frame of readable controller state, for the debug overlay. */
export interface GamepadSnapshot {
  connected: boolean;
  id: string;
  index: number;
  mapping: string;
  buttons: number[];
  axes: number[];
}
