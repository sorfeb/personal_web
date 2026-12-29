import type { RoadmapEntry } from '@/types/roadmap';

/**
 * Public roadmap: a curated subset of the Linear backlog (team s11o, project
 * personal_web).
 *
 * Linear is the source of truth. This file exists so the site does not depend
 * on a build-time call to a private workspace, which would put an API token in
 * the deploy env and private issue titles on a public page.
 *
 * The cost of that choice is drift, so keep it cheap to review:
 *
 * - Cap the list around ten entries. This is a roadmap, not a backlog mirror.
 * - Write themes, not tickets. An entry should survive a re-plan.
 * - Never paste an issue description; link the key via `issue` instead.
 * - Prune 'shipped' entries once they fall off the top of CHANGELOG.md.
 *
 * A stale roadmap is worse than no roadmap. If this list has not been touched
 * in two releases, delete the entries you no longer mean.
 */
export const ROADMAP: readonly RoadmapEntry[] = [
  {
    id: 'playlist-resolve',
    title: 'Every Spotify playlist playable',
    blurb:
      'Find each Spotify track on YouTube, so the media player covers the whole library instead of three hand-picked playlists.',
    status: 'someday',
    issue: 'SOR-152',
  },
  {
    id: 'vibe-map',
    title: 'Music vibe map',
    blurb:
      'The playlist as a map to browse by mood rather than by title. Parked: the Last.fm tags it was meant to run on turned out too sparse.',
    status: 'someday',
    issue: 'SOR-28',
  },
  {
    id: 'gamepad',
    title: 'Run the whole site on a controller',
    blurb:
      'Keyboard and gamepad share one input router. Open a card with A, scroll with the right stick, and back out of any page with B or Escape.',
    status: 'shipped',
    issue: 'SOR-131',
  },
  {
    id: 'wmp-a11y',
    title: 'A media player without a mouse',
    blurb:
      'The skin is still a bitmap, but its controls are now real buttons and sliders, for keyboard, controller and touch.',
    status: 'shipped',
    issue: 'SOR-136',
  },
  {
    id: 'chat',
    title: 'A chat room for visitors',
    blurb:
      'Read along without signing in, or sign in with GitHub to leave a message. New messages show up within seconds.',
    status: 'shipped',
    issue: 'SOR-156',
    shippedIn: 'v1.9.0',
  },
  {
    id: 'gamercard',
    title: 'The card as a Gamercard',
    blurb:
      'A mobile-first mini-CV shaped like an Xbox 360 gamercard, with a vCard download for anyone who wants the details in their contacts.',
    status: 'shipped',
    issue: 'SOR-59',
    shippedIn: 'v1.0.0',
  },
  {
    id: 'dos-games',
    title: 'DOS games on a virtual CRT',
    blurb:
      'DOOM and friends running in the dashboard through a self-hosted js-dos, framed by a CRT television. Later joined by the NES and the Game Boy family.',
    status: 'shipped',
    shippedIn: 'v1.3.0',
  },
  {
    id: 'achievements',
    title: 'Achievements and Gamerscore',
    blurb:
      'Exploring the site unlocks achievements. Progress is kept for guests and merged into the account on sign-in.',
    status: 'shipped',
    issue: 'SOR-139',
  },
  {
    id: 'now-playing',
    title: 'Now Playing screen',
    blurb: 'The Xbox 360 Now Playing layout, rebuilt for the playlists route.',
    status: 'shipped',
    shippedIn: 'v1.4.0',
  },
];

/** Badge count for the Roadmap tab: everything not yet shipped. */
export const OPEN_ROADMAP_COUNT = ROADMAP.filter((entry) => entry.status !== 'shipped').length;
