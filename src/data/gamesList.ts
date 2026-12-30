/**
 * Game catalog — the single source of truth for every playable title.
 *
 * Only games their authors gave away. Never a commercial ROM, a clone of one, or a
 * game that uses somebody else's characters. Check what the author's own page says
 * before adding one, and credit it here.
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

/** Where a game was at home, and which button powers it off: one its games do not use. */
export const PLATFORMS = {
  dos: { name: 'DOS', quitButton: 'B' },
  gb: { name: 'Game Boy', quitButton: 'Y' },
  gbc: { name: 'Game Boy Color', quitButton: 'Y' },
  gba: { name: 'Game Boy Advance', quitButton: 'Y' },
} as const;

export type Platform = keyof typeof PLATFORMS;

interface GameBase {
  /** URL segment: /games/[slug] */
  slug: string;
  title: string;
  year: number;
  developer: string;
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
  /** Episode actually shipped — always the shareware episode, never retail */
  episode: string;
  /** `.jsdos` bundle served statically; fetched only when the game launches */
  bundleUrl: string;
  /** What each button presses. */
  keys: Partial<Record<PadButton, DosKey>>;
}

export interface ConsoleGame extends GameBase {
  platform: Exclude<Platform, 'dos'>;
  /** The author's ROM, unchanged but for the gzip around it. Fetched when the game launches. */
  romUrl: string;
  /** SPDX name, when the author chose a licence. */
  license?: string;
  /** The author's own page, or the source code. */
  homepage: string;
}

export type Game = DosGame | ConsoleGame;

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

/** The buttons as they were printed on the machine, because its games call them that. */
const GAME_BOY_PAD = {
  controls: 'Arrows move · X is A · Z is B · Enter is Start · Shift is Select',
  actions: { a: 'A', b: 'B', start: 'START', select: 'SELECT' },
};
const GAME_BOY_ADVANCE_PAD = {
  controls: 'Arrows move · X is A · Z is B · A and S are L and R · Enter is Start',
  actions: { ...GAME_BOY_PAD.actions, l: 'L', r: 'R' },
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
  {
    slug: 'tobu-tobu-girl',
    platform: 'gbc',
    title: 'Tobu Tobu Girl Deluxe',
    year: 2019,
    developer: 'Tangram Games',
    license: 'MIT',
    homepage: 'https://tangramgames.itch.io/tobu-tobu-girl-deluxe',
    romUrl: '/assets/games/roms/tobu-tobu-girl.gbc.gz',
    iconUrl: '/assets/icons/dashboard/games/handheld.svg',
    blurb: 'Her cat floated away. Jump and dash from bat to bat, up into space, to get it back.',
    ...GAME_BOY_PAD,
  },
  {
    slug: 'shock-lobster',
    platform: 'gb',
    title: 'Shock Lobster',
    year: 2021,
    developer: 'tbsp',
    license: 'Zlib',
    homepage: 'https://tbsp.itch.io/shock-lobster',
    romUrl: '/assets/games/roms/shock-lobster.gb.gz',
    iconUrl: '/assets/icons/dashboard/games/handheld.svg',
    blurb: 'A lobster with electric claws against the whole sea. Mind your cooldowns.',
    ...GAME_BOY_PAD,
  },
  {
    slug: 'ucity',
    platform: 'gbc',
    title: 'uCity',
    year: 2016,
    developer: 'AntonioND',
    license: 'GPL-3.0-or-later',
    homepage: 'https://codeberg.org/SkyLyrac/ucity',
    romUrl: '/assets/games/roms/ucity.gbc.gz',
    iconUrl: '/assets/icons/dashboard/games/handheld.svg',
    blurb: 'A whole city builder on a Game Boy: zones, power lines, traffic and bad news.',
    ...GAME_BOY_PAD,
  },
  {
    slug: 'hat-wizard',
    platform: 'gba',
    title: 'The Hat Chooses the Wizard',
    year: 2021,
    developer: 'Corwin and Gwilym Kuiper',
    license: 'MPL-2.0',
    homepage: 'https://lostimmortal.itch.io/the-hat-chooses-the-wizard',
    romUrl: '/assets/games/roms/hat-wizard.gba.gz',
    iconUrl: '/assets/icons/dashboard/games/handheld.svg',
    blurb: 'Throw your hat, then fly after it. A platformer about commitment.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'minicraft',
    platform: 'gba',
    title: 'Minicraft',
    year: 2022,
    developer: 'Vulcalien, after Notch',
    license: 'GPL-3.0-or-later',
    homepage: 'https://github.com/Vulcalien/minicraft-gba',
    romUrl: '/assets/games/roms/minicraft.gba.gz',
    iconUrl: '/assets/icons/dashboard/games/handheld.svg',
    blurb: 'Notch wrote it in a weekend. Chop, craft, dig down, and find the Air Wizard.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'grimlight',
    platform: 'gba',
    title: 'Grimlight: The Hollow Bell',
    year: 2026,
    developer: 'retroromrunner',
    license: 'MIT',
    homepage: 'https://retroromrunner.itch.io/grimlight',
    romUrl: '/assets/games/roms/grimlight.gba.gz',
    iconUrl: '/assets/icons/dashboard/games/handheld.svg',
    blurb: 'A gothic puzzle of light and shadow. Nothing moves until you do.',
    ...GAME_BOY_ADVANCE_PAD,
  },
];

export function getGameBySlug(slug: string): Game | undefined {
  return GAMES.find((game) => game.slug === slug);
}
