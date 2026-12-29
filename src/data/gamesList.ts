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
 *
 * Some DOS games will not start, or are silent, until their SETUP has run. Those bundles
 * hold the settings it wrote (Sound Blaster 16, port 220, IRQ 7, DMA 1) beside the
 * original files. Jazz Jackrabbit's SETUP also puts them in its own `MDRV004D.MUS`.
 */

import type { PadButton } from '@/lib/emulators/types';

/** Key names that public/embed/dos.html understands. */
export type DosKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ctrl'
  | 'space'
  | 'alt'
  | 'shift'
  | 'enter'
  | 'esc'
  | 'a';

/** Everything but the directions, which every game has. */
export type ActionButton = Exclude<PadButton, 'up' | 'down' | 'left' | 'right'>;

const ICONS = '/assets/icons/dashboard/games';

/** Where a game was at home, and which button powers it off: one its games do not use. */
export const PLATFORMS = {
  dos: { name: 'DOS', quitButton: 'B', iconUrl: `${ICONS}/tv.svg` },
  nes: { name: 'NES', quitButton: 'Y', iconUrl: `${ICONS}/tv.svg` },
  gb: { name: 'Game Boy', quitButton: 'Y', iconUrl: `${ICONS}/handheld.svg` },
  gbc: { name: 'Game Boy Color', quitButton: 'Y', iconUrl: `${ICONS}/handheld.svg` },
  gba: { name: 'Game Boy Advance', quitButton: 'Y', iconUrl: `${ICONS}/handheld.svg` },
} as const;

export type Platform = keyof typeof PLATFORMS;

interface GameBase {
  /** URL segment: /games/[slug] */
  slug: string;
  title: string;
  year: number;
  developer: string;
  /** Dashboard-style line icon on the in-game volume pill, when it is not the platform's. */
  iconUrl?: string;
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
  /** Whether it is played with the mouse too. Such a game asks for a click to capture it. */
  mouse?: boolean;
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

interface Shelf {
  id: string;
  title: string;
  /** Short enough for a phone's row of tabs. */
  tab: string;
  platforms: readonly Platform[];
}

/** The shelves on /games, in order. */
export const SHELVES: readonly Shelf[] = [
  { id: 'dos', title: 'DOS', tab: 'DOS', platforms: ['dos'] },
  { id: 'nes', title: 'NES', tab: 'NES', platforms: ['nes'] },
  { id: 'gb', title: 'Game Boy', tab: 'GB', platforms: ['gb', 'gbc'] },
  { id: 'gba', title: 'Game Boy Advance', tab: 'GBA', platforms: ['gba'] },
];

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
const DOS_MENU = { start: 'Enter', select: 'Menu' };

/** The buttons as they were printed on the machine, because its games call them that. */
const TWO_BUTTON_PAD = {
  controls: 'Arrows move · X is A · Z is B · Enter is Start · Shift is Select',
  actions: { a: 'A', b: 'B', start: 'START', select: 'SELECT' },
};
const GAME_BOY_ADVANCE_PAD = {
  controls: 'Arrows move · X is A · Z is B · A and S are L and R · Enter is Start',
  actions: { ...TWO_BUTTON_PAD.actions, l: 'L', r: 'R' },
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
    mouse: true,
    keys: DOS_KEYS,
    iconUrl: `${ICONS}/doom.svg`,
    blurb: 'The one that changed everything. Rip and tear through the UAC base on Phobos.',
    controls: 'Arrows move · Ctrl fires · Space opens doors · Esc for menu',
    actions: { a: 'Fire', x: 'Open', y: 'Strafe', ...DOS_MENU },
  },
  {
    slug: 'wolf3d',
    platform: 'dos',
    title: 'Wolfenstein 3D',
    year: 1992,
    developer: 'id Software',
    episode: 'Episode 1: Escape from Wolfenstein (shareware)',
    bundleUrl: '/assets/games/wolf3d.jsdos',
    mouse: true,
    keys: DOS_KEYS,
    iconUrl: `${ICONS}/wolf3d.svg`,
    blurb: 'The grandfather of the FPS. Escape Castle Wolfenstein floor by floor.',
    controls: 'Arrows move · Ctrl fires · Space opens doors · Esc for menu',
    actions: { a: 'Fire', x: 'Open', y: 'Strafe', ...DOS_MENU },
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
    iconUrl: `${ICONS}/keen.svg`,
    blurb: 'Eight-year-old genius Billy Blaze defends Earth in his homemade rocket.',
    controls: 'Arrows move · Ctrl jumps · Alt pogo · Esc for menu',
    actions: { a: 'Jump', y: 'Pogo', x: 'Status', ...DOS_MENU },
  },
  {
    slug: 'duke3d',
    platform: 'dos',
    title: 'Duke Nukem 3D',
    year: 1996,
    developer: '3D Realms',
    episode: 'Episode 1: L.A. Meltdown (shareware)',
    bundleUrl: '/assets/games/duke3d.jsdos',
    mouse: true,
    keys: { ...DOS_KEYS, y: 'a' },
    blurb: 'Aliens landed on the wrong guy. Loud, crude, and full of light switches that work.',
    controls: 'Arrows move · Ctrl fires · Space opens · A jumps · Esc for menu',
    actions: { a: 'Fire', x: 'Open', y: 'Jump', ...DOS_MENU },
  },
  {
    slug: 'heretic',
    platform: 'dos',
    title: 'Heretic',
    year: 1994,
    developer: 'Raven Software / id Software',
    episode: 'Episode 1: City of the Damned (shareware)',
    bundleUrl: '/assets/games/heretic.jsdos',
    mouse: true,
    keys: DOS_KEYS,
    blurb: 'DOOM with a spell book. Elven wands, gargoyles, and a tome that upgrades everything.',
    controls: 'Arrows move · Ctrl fires · Space opens doors · Esc for menu',
    actions: { a: 'Fire', x: 'Open', y: 'Strafe', ...DOS_MENU },
  },
  {
    slug: 'jazz',
    platform: 'dos',
    title: 'Jazz Jackrabbit',
    year: 1994,
    developer: 'Epic MegaGames',
    episode: 'Episode 1: Turtle Terror (shareware)',
    bundleUrl: '/assets/games/jazz.jsdos',
    keys: { ...DOS_KEYS, a: 'alt', y: 'ctrl' },
    blurb: 'A green hare with a big gun, at the speed PCs were not supposed to manage.',
    controls: 'Arrows run · Alt jumps · Space fires · Ctrl changes weapon',
    actions: { a: 'Jump', x: 'Fire', y: 'Weapon', ...DOS_MENU },
  },
  {
    slug: 'raptor',
    platform: 'dos',
    title: 'Raptor: Call of the Shadows',
    year: 1994,
    developer: 'Cygnus Studios / Apogee',
    episode: 'Sector 1: Bravo Sector (shareware)',
    bundleUrl: '/assets/games/raptor.jsdos',
    keys: DOS_KEYS,
    blurb: 'Fly for hire, get paid per wreck, spend it all on a bigger gun.',
    controls: 'Arrows fly · Ctrl fires · Space changes weapon · Esc for menu',
    actions: { a: 'Fire', x: 'Weapon', y: 'Special', ...DOS_MENU },
  },
  {
    slug: 'keen4',
    platform: 'dos',
    title: 'Commander Keen 4',
    year: 1991,
    developer: 'id Software / Apogee',
    episode: 'Secret of the Oracle (shareware)',
    bundleUrl: '/assets/games/keen4.jsdos',
    keys: DOS_KEYS,
    blurb: 'Keen again, now with a proper pogo stick and a forest full of slugs.',
    controls: 'Arrows move · Ctrl jumps · Alt pogo · Space shoots · Esc for menu',
    actions: { a: 'Jump', y: 'Pogo', x: 'Shoot', ...DOS_MENU },
  },
  {
    slug: 'hocus',
    platform: 'dos',
    title: 'Hocus Pocus',
    year: 1994,
    developer: 'Moonlite Software / Apogee',
    episode: 'Episode 1: Time Tripping (shareware)',
    bundleUrl: '/assets/games/hocus.jsdos',
    keys: { ...DOS_KEYS, x: 'alt' },
    blurb: 'An apprentice wizard collects crystals to marry his girlfriend. Reasonable terms.',
    controls: 'Arrows walk · Ctrl jumps · Alt casts · Esc for menu',
    actions: { a: 'Jump', x: 'Cast', ...DOS_MENU },
  },
  {
    slug: 'jill',
    platform: 'dos',
    title: 'Jill of the Jungle',
    year: 1992,
    developer: 'Epic MegaGames',
    episode: 'Volume 1 (shareware)',
    bundleUrl: '/assets/games/jill.jsdos',
    keys: { ...DOS_KEYS, a: 'shift', x: 'alt' },
    blurb: 'Epic, long before Unreal. Throw knives, and now and then become a bird.',
    controls: 'Arrows move · Shift jumps · Alt throws · Esc for menu',
    actions: { a: 'Jump', x: 'Throw', ...DOS_MENU },
  },
  {
    slug: 'annalog',
    platform: 'nes',
    title: 'Annalog',
    year: 2026,
    developer: 'Matthew Steele',
    license: 'GPL-3.0-or-later',
    homepage: 'https://github.com/mdsteele/annalog',
    romUrl: '/assets/games/roms/annalog.nes.gz',
    blurb: 'A ruined city full of broken machines, and you write the programs that fix them.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'nova-the-squirrel',
    platform: 'nes',
    title: 'Nova the Squirrel',
    year: 2018,
    developer: 'NovaSquirrel',
    license: 'GPL-3.0-or-later AND CC-BY-NC-SA-4.0',
    homepage: 'https://github.com/NovaSquirrel/NovaTheSquirrel',
    romUrl: '/assets/games/roms/nova-the-squirrel.nes.gz',
    blurb:
      'A green squirrel borrows powers from whatever she defeats. A whole platformer, given away.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'guild-quest',
    platform: 'nes',
    title: 'Guild Quest',
    year: 2024,
    developer: 'Johnybot',
    homepage: 'https://johnybot.itch.io/guild-quest',
    romUrl: '/assets/games/roms/guild-quest.nes.gz',
    blurb: 'Three adventurers take whatever job pays. This one pays badly.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'cybercoaster',
    platform: 'nes',
    title: 'Cybercoaster',
    year: 2025,
    developer: 'Fizzer & noby',
    license: 'CC-BY-4.0',
    homepage: 'https://github.com/nesdev-org/homebrew-db/tree/HEAD/entries/cybercoaster',
    romUrl: '/assets/games/roms/cybercoaster.nes.gz',
    blurb: 'A rollercoaster through a tunnel, at a speed this machine should not manage.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'kart-racer',
    platform: 'nes',
    title: 'Kart Racer',
    year: 2024,
    developer: 'Johnybot',
    homepage: 'https://johnybot.itch.io/kart-racer',
    romUrl: '/assets/games/roms/kart-racer.nes.gz',
    blurb: 'Small karts, tight corners, and three others who want the same line.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'irritating-ship',
    platform: 'nes',
    title: 'Irritating Ship',
    year: 2022,
    developer: 'Fiskbit',
    homepage: 'https://fiskbit.itch.io/irritating-ship',
    romUrl: '/assets/games/roms/irritating-ship.nes.gz',
    blurb: 'Turn, thrust, drift, touch the wall. The name is a warning.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'thwaite',
    platform: 'nes',
    title: 'Thwaite',
    year: 2011,
    developer: 'Damian Yerrick',
    license: 'GPL-3.0-or-later',
    homepage: 'https://github.com/pinobatch/thwaite-nes',
    romUrl: '/assets/games/roms/thwaite.nes.gz',
    blurb: 'Missiles fall on a village every night. In the morning you talk to the neighbours.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'color-match-combat',
    platform: 'nes',
    title: 'Color Match Combat',
    year: 2023,
    developer: 'Johnybot',
    homepage: 'https://johnybot.itch.io/color-match-combat',
    romUrl: '/assets/games/roms/color-match-combat.nes.gz',
    blurb: 'Blow up your blocks and the rubble lands on somebody else.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'tiny-golf',
    platform: 'nes',
    title: 'Tiny Golf',
    year: 2024,
    developer: 'Johnybot',
    homepage: 'https://johnybot.itch.io/tiny-golf',
    romUrl: '/assets/games/roms/tiny-golf.nes.gz',
    blurb: 'Minigolf, small enough to finish before the kettle boils.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'dig',
    platform: 'nes',
    title: 'DIG',
    year: 2024,
    developer: 'Johnybot',
    homepage: 'https://johnybot.itch.io/dig',
    romUrl: '/assets/games/roms/dig.nes.gz',
    blurb: 'Drive a drill through the dark until you have dug up the price of your freedom.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'concentration-room',
    platform: 'nes',
    title: 'Concentration Room',
    year: 2010,
    developer: 'Damian Yerrick',
    license: 'GPL-3.0-or-later',
    homepage: 'https://github.com/pinobatch/croom-nes',
    romUrl: '/assets/games/roms/concentration-room.nes.gz',
    blurb:
      'Turn over two cards and remember them. There is a story about a laboratory accident too.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'sudoku-23',
    platform: 'nes',
    title: 'Sudoku 23',
    year: 2023,
    developer: 'Johnybot',
    homepage: 'https://johnybot.itch.io/sudoku-23',
    romUrl: '/assets/games/roms/sudoku-23.nes.gz',
    blurb: 'Sudoku, on a machine that has never heard of it.',
    ...TWO_BUTTON_PAD,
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
    blurb: 'Her cat floated away. Jump and dash from bat to bat, up into space, to get it back.',
    ...TWO_BUTTON_PAD,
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
    blurb: 'A lobster with electric claws against the whole sea. Mind your cooldowns.',
    ...TWO_BUTTON_PAD,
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
    blurb: 'A whole city builder on a Game Boy: zones, power lines, traffic and bad news.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'deadeus',
    platform: 'gb',
    title: 'Deadeus',
    year: 2019,
    developer: 'Izma',
    homepage: 'https://izma.itch.io/deadeus',
    romUrl: '/assets/games/roms/deadeus.gb.gz',
    blurb: 'A boy dreams that everyone dies in three days. A horror story with eleven endings.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'dangan',
    platform: 'gb',
    title: 'Dangan GB',
    year: 2019,
    developer: 'Snorpung and Nordloef',
    homepage: 'https://snorpung.itch.io/dangan-gb',
    romUrl: '/assets/games/roms/dangan.gb.gz',
    blurb: 'Bullet hell on a screen the size of a stamp.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'porklike',
    platform: 'gb',
    title: 'Porklike GB',
    year: 2021,
    developer: 'binji, after LazyDevs',
    license: 'MIT',
    homepage: 'https://binji.itch.io/porklikegb',
    romUrl: '/assets/games/roms/porklike.gb.gz',
    blurb: 'A roguelike for a coffee break. Everything moves when you do.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'renegade-rush',
    platform: 'gb',
    title: 'Renegade Rush',
    year: 2021,
    developer: 'quinnp',
    license: 'MIT',
    homepage: 'https://quinnp.itch.io/renegade-rush',
    romUrl: '/assets/games/roms/renegade-rush.gb.gz',
    blurb: 'A car, a machine gun, and a road that never ends.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'wyrmhole',
    platform: 'gb',
    title: 'Wyrmhole',
    year: 2022,
    developer: 'quinnp',
    license: 'MIT',
    homepage: 'https://quinnp.itch.io/wyrmhole',
    romUrl: '/assets/games/roms/wyrmhole.gb.gz',
    blurb: 'Circle the edge of the hole and shoot what comes out of it.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'airaki',
    platform: 'gbc',
    title: 'Airaki',
    year: 2014,
    developer: 'furrtek',
    license: 'GPL-3.0-or-later',
    homepage: 'https://github.com/furrtek/Airaki',
    romUrl: '/assets/games/roms/airaki.gbc.gz',
    blurb: 'A duel by matching tiles. Four months of assembly went into it.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'gb-corp',
    platform: 'gbc',
    title: 'GB Corp.',
    year: 2021,
    developer: 'Dr. Ludos',
    license: 'MIT',
    homepage: 'https://drludos.itch.io/gb-corp',
    romUrl: '/assets/games/roms/gb-corp.gbc.gz',
    blurb: 'An idle game about a company of Game Boys. Hire, upgrade, look away.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'tuff',
    platform: 'gbc',
    title: 'Tuff',
    year: 2014,
    developer: 'BonsaiDen',
    license: 'MIT',
    homepage: 'https://github.com/BonsaiDen/Tuff.gb',
    romUrl: '/assets/games/roms/tuff.gbc.gz',
    blurb: 'A small jumper with a big cave to explore, room by room.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'libbet',
    platform: 'gbc',
    title: 'Libbet and the Magic Floor',
    year: 2018,
    developer: 'Damian Yerrick',
    license: 'Zlib',
    homepage: 'https://github.com/pinobatch/libbet',
    romUrl: '/assets/games/roms/libbet.gbc.gz',
    blurb: 'Roll and jump from shade to shade, and leave a track on nearly all of them.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: 'aevilia',
    platform: 'gbc',
    title: 'Aevilia',
    year: 2017,
    developer: 'ISSOtm and the AeviDev team',
    license: 'Apache-2.0',
    homepage: 'https://github.com/ISSOtm/Aevilia-GB',
    romUrl: '/assets/games/roms/aevilia.gbc.gz',
    blurb: 'The start of a role-playing game that was going to be huge.',
    ...TWO_BUTTON_PAD,
  },
  {
    slug: '2048',
    platform: 'gb',
    title: '2048',
    year: 2014,
    developer: 'Sanqui',
    license: 'Zlib',
    homepage: 'https://github.com/Sanqui/2048-gb',
    romUrl: '/assets/games/roms/2048.gb.gz',
    blurb: 'You know this one. Now it runs on four batteries.',
    ...TWO_BUTTON_PAD,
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
    blurb: 'Notch wrote it in a weekend. Chop, craft, dig down, and find the Air Wizard.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'skyland',
    platform: 'gba',
    title: 'Skyland',
    year: 2021,
    developer: 'Evan Bowman',
    license: 'MPL-2.0',
    homepage: 'https://github.com/evanbowman/skyland',
    romUrl: '/assets/games/roms/skyland.gba.gz',
    blurb:
      'Build a castle in the sky, crew it, and take apart the other castles. A big one: 11 MB.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'varooom',
    platform: 'gba',
    title: 'Varooom 3D',
    year: 2021,
    developer: 'GValiente, tempest and Kaappis',
    homepage: 'https://github.com/GValiente/butano/tree/master/games/varooom-3d',
    romUrl: '/assets/games/roms/varooom.gba.gz',
    blurb: 'Polygons on a Game Boy Advance, at racing speed.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'purple-night',
    platform: 'gba',
    title: 'The Purple Night',
    year: 2021,
    developer: 'Corwin and Gwilym Kuiper',
    license: 'MPL-2.0',
    homepage: 'https://lostimmortal.itch.io/the-purple-night',
    romUrl: '/assets/games/roms/purple-night.gba.gz',
    blurb: 'Your sword is your health bar: hurt, you are shorter, faster and braver.',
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
    blurb: 'A gothic puzzle of light and shadow. Nothing moves until you do.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'solar-guard',
    platform: 'gba',
    title: 'Solar Guard',
    year: 2021,
    developer: 'Deft Spade',
    license: 'GPL-3.0-only',
    homepage: 'https://deft-spade.itch.io/solar-guard',
    romUrl: '/assets/games/roms/solar-guard.gba.gz',
    blurb: 'A cockpit, a radar, and five missions around the solar system.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'butano-fighter',
    platform: 'gba',
    title: 'Butano Fighter',
    year: 2020,
    developer: 'GValiente',
    homepage: 'https://github.com/GValiente/butano/tree/master/games/butano-fighter',
    romUrl: '/assets/games/roms/butano-fighter.gba.gz',
    blurb: 'You are a gas bottle. Shoot everything that is not.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'collie-defence',
    platform: 'gba',
    title: 'Collie Defence',
    year: 2022,
    developer: 'vayan',
    license: 'CC-BY-SA-4.0',
    homepage: 'https://xvayan.itch.io/collie-defence',
    romUrl: '/assets/games/roms/collie-defence.gba.gz',
    blurb: 'You are a border collie. The sheep are counting on you, and on your towers.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'symbol-merged',
    platform: 'gba',
    title: 'Symbol Merged',
    year: 2021,
    developer: 'copyrat90',
    license: 'MIT',
    homepage: 'https://copyrat90.itch.io/sym-merged',
    romUrl: '/assets/games/roms/symbol-merged.gba.gz',
    blurb: 'Pick up two symbols, press them together, and use what comes out.',
    ...GAME_BOY_ADVANCE_PAD,
  },
  {
    slug: 'meteorain',
    platform: 'gba',
    title: 'MeteoRain',
    year: 2021,
    developer: 'Dr. Ludos',
    license: 'MIT',
    homepage: 'https://drludos.itch.io/meteorain-gba-jam-2021',
    romUrl: '/assets/games/roms/meteorain.gba.gz',
    blurb: 'Rocks fall. Do not be under them. Written entirely in Lua.',
    ...GAME_BOY_ADVANCE_PAD,
  },
];

export function getGameBySlug(slug: string): Game | undefined {
  return GAMES.find((game) => game.slug === slug);
}
