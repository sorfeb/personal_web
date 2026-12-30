import type { Game } from '@/data/gamesList';

/** The buttons a game can be given, whatever pressed them. Named as on an Xbox pad. */
export const PAD_BUTTONS = [
  'up',
  'down',
  'left',
  'right',
  'a',
  'b',
  'x',
  'y',
  'l',
  'r',
  'start',
  'select',
] as const;

export type PadButton = (typeof PAD_BUTTONS)[number];

export type EmulatorStatus = 'booting' | 'running' | 'exited' | 'failed';

export interface EmulatorHost<G extends Game = Game> {
  game: G;
  /** Empty element the emulator puts its picture in. Emptied again by `stop`. */
  screen: HTMLElement;
  /** Volume to start at, 0 to 1. */
  volume: number;
  onStatus: (status: EmulatorStatus) => void;
}

/** A running game. How it runs (a frame, a canvas) stays behind this. */
export interface Emulator {
  press: (button: PadButton, down: boolean) => void;
  setVolume: (volume: number) => void;
  /** Ends the game and frees what it held. Nothing may be called after it. */
  stop: () => void;
}

export type StartEmulator<G extends Game = Game> = (
  host: EmulatorHost<G>,
) => Emulator | Promise<Emulator>;
