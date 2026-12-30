import type { Game } from '@/data/gamesList';
import { startDos } from './dos';
import type { Emulator, EmulatorHost } from './types';

/** Starts whichever emulator plays this game's platform. */
export const startEmulator = async (host: EmulatorHost<Game>): Promise<Emulator> => startDos(host);
