import type { Game } from '@/data/gamesList';
import { startDos } from './dos';
import type { Emulator, EmulatorHost } from './types';

/** Starts whichever emulator plays this game's platform. */
export const startEmulator = async ({ game, ...host }: EmulatorHost<Game>): Promise<Emulator> => {
  if (game.platform === 'dos') return startDos({ game, ...host });
  // Loaded only now: it brings its WebAssembly along.
  const { startConsole } = await import('./console');
  return startConsole({ game, ...host });
};
