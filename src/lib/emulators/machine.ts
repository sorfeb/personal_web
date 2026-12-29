import type { ConsoleGame } from '@/data/gamesList';
import type { PadButton } from './types';

/** A console with a cartridge in it: what `startConsole` needs from an emulator. */
export interface Machine {
  width: number;
  height: number;
  /** The frames it draws in a second. */
  fps: number;
  /** The sound samples it makes in a second. */
  soundRate: number;
  nextFrame: () => void;
  /** Draws the last frame. */
  draw: (canvas: CanvasRenderingContext2D) => void;
  /** The last frame's sound, one array for each side, -1 to 1. */
  sound: () => Float32Array<ArrayBuffer>[];
  press: (button: PadButton, down: boolean) => void;
  /** Whether the cartridge had a battery to keep its saves. */
  hasBattery: boolean;
  save: () => Uint8Array;
  restore: (save: Uint8Array) => void;
  free: () => void;
}

/** Loads the emulator, and puts the cartridge in. */
export type InsertCartridge = (
  loadRom: Promise<Uint8Array>,
  platform: ConsoleGame['platform'],
) => Promise<Machine>;
