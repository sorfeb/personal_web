/**
 * Game catalog — the single source of truth for every playable title.
 *
 * Every DOS entry is a legally redistributable shareware episode, bundled as a
 * `.jsdos` archive (unmodified original files + the shareware license text +
 * a dosbox config) under `public/assets/games/`.
 *
 * Never bundle a retail data file (`DOOM.WAD`, `.WL6`). Both have turned up in
 * archives that called themselves shareware, so check what is inside first:
 * `DOOM1.WAD`, `.WL1` and `.CK1` are the shareware ones.
 */

import type { PadButton } from '@/lib/emulators/types';

/** Key names that public/embed/dos.html understands. */
export type DosKey = 'up' | 'down' | 'left' | 'right' | 'ctrl' | 'space' | 'alt' | 'enter' | 'esc';

/** Everything but the directions, which every game has. */
export type ActionButton = Exclude<PadButton, 'up' | 'down' | 'left' | 'right'>;

interface GameBase {
  /** URL segment: /games/[slug] */
  slug: string;
  title: string;
  year: number;
  developer: string;
  /** Episode actually shipped — always the shareware episode, never retail */
  episode: string;
  /** Dashboard-style line icon; doubles as the badge on the in-game volume pill */
  iconUrl: string;
  /** One-liner for the hub card */
  blurb: string;
  /** Keyboard help, shown under the television */
  controls: string;
  /** What each button does, by name. These are the buttons a phone draws on the screen. */
  actions: Partial<Record<ActionButton, string>>;
}

export interface DosGame extends GameBase {
  platform: 'dos';
  /** `.jsdos` bundle served statically; fetched only when the game launches */
  bundleUrl: string;
  /** What each button presses. */
  keys: Partial<Record<PadButton, DosKey>>;
}

export type Game = DosGame;

/** Right for most DOS games of the time. A game with keys of its own overrides it. */
const DOS_KEYS: DosGame['keys'] = {
  up: 'up',
  down: 'down',
  left: 'left',
  right: 'right',
  a: 'ctrl',
  x: 'space',
  y: 'alt',
  start: 'enter',
  select: 'esc',
};

export const GAMES: readonly Game[] = [
  {
    slug: 'doom',
    platform: 'dos',
    title: 'DOOM',
    year: 1993,
    developer: 'id Software',
    episode: 'Episode 1: Knee-Deep in the Dead (shareware)',
    bundleUrl: '/assets/games/doom.jsdos',
    keys: DOS_KEYS,
    iconUrl: '/assets/icons/dashboard/games/doom.svg',
    blurb: 'The one that changed everything. Rip and tear through the UAC base on Phobos.',
    controls: 'Arrows move · Ctrl fires · Space opens doors · Esc for menu',
    actions: { a: 'Fire', x: 'Open', y: 'Strafe', start: 'Enter', select: 'Menu' },
  },
  {
    slug: 'wolf3d',
    platform: 'dos',
    title: 'Wolfenstein 3D',
    year: 1992,
    developer: 'id Software',
    episode: 'Episode 1: Escape from Wolfenstein (shareware)',
    bundleUrl: '/assets/games/wolf3d.jsdos',
    keys: DOS_KEYS,
    iconUrl: '/assets/icons/dashboard/games/wolf3d.svg',
    blurb: 'The grandfather of the FPS. Escape Castle Wolfenstein floor by floor.',
    controls: 'Arrows move · Ctrl fires · Space opens doors · Esc for menu',
    actions: { a: 'Fire', x: 'Open', y: 'Strafe', start: 'Enter', select: 'Menu' },
  },
  {
    slug: 'keen',
    platform: 'dos',
    title: 'Commander Keen',
    year: 1990,
    developer: 'id Software / Apogee',
    episode: 'Episode 1: Marooned on Mars (shareware)',
    bundleUrl: '/assets/games/keen.jsdos',
    keys: DOS_KEYS,
    iconUrl: '/assets/icons/dashboard/games/keen.svg',
    blurb: 'Eight-year-old genius Billy Blaze defends Earth in his homemade rocket.',
    controls: 'Arrows move · Ctrl jumps · Alt pogo · Esc for menu',
    actions: { a: 'Jump', y: 'Pogo', x: 'Status', start: 'Enter', select: 'Menu' },
  },
];

export function getGameBySlug(slug: string): Game | undefined {
  return GAMES.find((game) => game.slug === slug);
}
