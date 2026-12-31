import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { connectPad, press } from './pad';

/** How loud things are, and which of them make a sound. */

const STORAGE_KEY = 'sorosfebria-volume';
const GUEST = {
  id: null,
  name: 'Guest',
  avatar: 'guest_gamerpic.webp',
  gamerscore: 0,
  isGuest: true,
};
const SONG = {
  source: 'audio',
  id: 't1',
  name: 'Test',
  artist: 'Test',
  url: '/assets/audio/ps2_owawa.wav?song',
  duration: 1,
};
const VIDEO = { source: 'youtube', id: 'y1', name: 'Video', youtubeVideoId: 'abcdefghijk' };
const ANSWERS: Record<string, unknown> = {
  'user.getProfile': GUEST,
  'user.getAvailableAvatars': [
    { id: '20001.png', name: '20001', path: '/assets/avatars/20001.png' },
  ],
};

type SoundWindow = Window & {
  __played: { file: string; volume: number }[];
  __loudness: number[];
};

/** Nothing from other people's servers, and every sound the page starts written down. */
const prepare = async (page: Page, answers: Record<string, unknown> = {}) => {
  const host = new URL(test.info().project.use.baseURL!).host;
  await page.route(
    (url) => url.host !== host,
    (route) => route.abort(),
  );
  await page.route('**/api/trpc/**', (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    return route.fulfill({
      json: procedures.map((name) => ({
        result: { data: answers[name] ?? ANSWERS[name] ?? null },
      })),
    });
  });
  await page.addInitScript(() => {
    const played: SoundWindow['__played'] = [];
    Object.assign(window, { __played: played });
    HTMLMediaElement.prototype.play = function () {
      played.push({ file: this.src.split('/').pop()!, volume: this.volume });
      return Promise.resolve();
    };
  });
};

const played = (page: Page) =>
  page.evaluate(() => (window as unknown as SoundWindow).__played.map(({ file }) => file));

const save = (page: Page, value: string) =>
  page.addInitScript(([key, saved]) => localStorage.setItem(key, saved), [STORAGE_KEY, value]);

/** The profile card gets its name from the API, so by then the page is interactive. */
const openHome = async (page: Page) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open profile for Guest' })).toBeVisible({
    timeout: 15_000,
  });
};

const guide = (page: Page) => page.getByRole('dialog');
const openSettings = async (page: Page) => {
  await openHome(page);
  await page.getByRole('button', { name: 'Open profile for Guest' }).click();
  await guide(page)
    .getByRole('navigation')
    .getByRole('button', { name: 'Settings', exact: true })
    .click({ timeout: 15_000 });
  await expect(guide(page).getByRole('slider', { name: 'Volume' })).toBeVisible();
};

test('the volume is remembered', async ({ page }) => {
  await prepare(page);
  await openHome(page);
  const volume = page.getByRole('slider', { name: 'Volume' });
  await expect(volume).toHaveValue('0.2');
  await volume.fill('0.65');

  await openHome(page);
  await expect(volume).toHaveValue('0.65');
  await page.getByRole('tab', { name: 'Games' }).click();
  const loudness = await page.evaluate(
    () => (window as unknown as SoundWindow).__played.at(-1)!.volume,
  );
  expect(loudness).toBeCloseTo(0.65);
});

for (const nonsense of ['', 'loud', '7', '-1', 'NaN'])
  test(`a saved volume of "${nonsense}" is ignored`, async ({ page }) => {
    await save(page, nonsense);
    await prepare(page);
    await openHome(page);
    await expect(page.getByRole('slider', { name: 'Volume' })).toHaveValue('0.2');
  });

test('the volume slider shows when it has the focus', async ({ page }) => {
  await prepare(page);
  await openHome(page);
  const volume = page.getByRole('slider', { name: 'Volume' });
  const ring = () => volume.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(await ring()).toBe('none');
  await volume.focus();
  await page.keyboard.press('ArrowRight');
  expect(await ring()).toBe('solid');
});

test('the Guide has a volume row, and the arrow keys do not get stuck on it', async ({ page }) => {
  await prepare(page);
  await openSettings(page);
  const volume = guide(page).getByRole('slider', { name: 'Volume' });
  await volume.focus();
  await page.keyboard.press('ArrowRight');
  await expect(volume).toHaveAttribute('aria-valuetext', '21%');
  await page.keyboard.press('ArrowDown');
  await expect(guide(page).getByRole('switch', { name: 'Toggle CRT filter' })).toBeFocused();
  await expect(volume).toHaveAttribute('aria-valuetext', '21%');
  await page.keyboard.press('ArrowUp');
  await expect(volume).toBeFocused();
});

test('a controller can change the volume in the Guide', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Controllers work in the desktop layout only');
  await prepare(page);
  await connectPad(page);

  await openSettings(page);
  const volume = guide(page).getByRole('slider', { name: 'Volume' });
  const crt = guide(page).getByRole('switch', { name: 'Toggle CRT filter' });
  await crt.focus();
  await press(page, 'UP');
  await expect(volume).toBeFocused();
  await press(page, 'RIGHT');
  await expect(volume).toHaveAttribute('aria-valuetext', '25%');
  await press(page, 'LEFT');
  await press(page, 'LEFT');
  await expect(volume).toHaveAttribute('aria-valuetext', '15%');
  await press(page, 'DOWN');
  await expect(crt).toBeFocused();
  await expect(volume).toHaveAttribute('aria-valuetext', '15%');
});

test('music follows the site volume', async ({ page }) => {
  await save(page, '0.5');
  await prepare(page, { 'audio.getCatalog': [SONG], 'audio.getYouTubePlaylist': [] });
  await openHome(page);
  await page.getByRole('button', { name: 'Show Music Player' }).click();
  await page
    .locator('#wmp-player-portal')
    .getByRole('button', { name: 'Play', exact: true })
    .click({ timeout: 15_000 });
  // Half the site's volume times the player's own 75%.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as SoundWindow).__played.findLast(({ file }) => file.endsWith('?song'))
            ?.volume,
      ),
    )
    .toBeCloseTo(0.375);
});

test('so does a song from YouTube', async ({ page }) => {
  await prepare(page, { 'audio.getYouTubePlaylist': [VIDEO] });
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        window.__loudness = [];
        window.YT = { Player: function (el, { events }) {
          const player = {
            getDuration: () => 100, getCurrentTime: () => 0, destroy() {}, seekTo() {},
            setVolume(volume) { window.__loudness.push(volume); },
            playVideo() {}, pauseVideo() {}, loadVideoById() {}, cueVideoById() {},
          };
          setTimeout(() => events.onReady({ target: player }));
          return player;
        } };
        window.onYouTubeIframeAPIReady();`,
    }),
  );
  await openHome(page);
  await page.getByRole('button', { name: 'Show Music Player' }).click();
  // Quiet by default, but not silent.
  await expect
    .poll(() => page.evaluate(() => (window as unknown as SoundWindow).__loudness?.at(-1)), {
      timeout: 15_000,
    })
    .toBe(15);
});

test('a game starts at the site volume', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have buttons for the volume');
  await save(page, '0.6');
  await prepare(page);
  await page.goto('/games/doom');
  await expect(page.getByRole('slider', { name: 'DOOM volume' })).toHaveValue('0.6');
});

test('only an achievement plays the chime', async ({ page }) => {
  await prepare(page);
  await openHome(page);
  const chimes = async () =>
    (await played(page)).filter((file) => file.startsWith('achievement')).length;
  // The first visit earns one. Not checked by its toast, which may be gone by now.
  await expect.poll(chimes).toBe(1);

  await page.getByRole('button', { name: 'Open profile for Guest' }).click();
  await guide(page)
    .getByRole('navigation')
    .getByRole('button', { name: 'Theme', exact: true })
    .click({ timeout: 15_000 });
  await guide(page).getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'No changes to apply' })).toBeVisible();
  expect(await chimes()).toBe(1);
});

test('a failure is heard, and a success stays silent', async ({ page }) => {
  await prepare(page);
  await page.goto('/design-system');
  await page.getByRole('tab', { name: 'Toast' }).click();
  const files = async () => (await played(page)).filter((file) => file === 'xbox_error.mp3').length;

  await page.getByRole('button', { name: 'Success', exact: true }).click({ timeout: 15_000 });
  await expect(page.getByRole('status').filter({ hasText: 'loaded successfully' })).toBeVisible();
  expect(await files()).toBe(0);

  await page.getByRole('button', { name: 'Error', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Failed to load' })).toBeVisible();
  await expect.poll(files).toBe(1);
});

test('every sound in the collection has a file and can be played', async ({ page, request }) => {
  await prepare(page);
  await page.goto('/design-system');
  await page.getByRole('tab', { name: 'Sounds' }).click();
  const sounds = page.getByRole('tabpanel').getByRole('button');
  await expect(page.getByRole('heading', { name: 'Xbox (2001)' })).toBeVisible({ timeout: 15_000 });

  for (const sound of await sounds.all()) {
    const file = (await sound.getAttribute('title'))!;
    await sound.click();
    expect((await played(page)).at(-1)).toBe(file);
    const answer = await request.head(`/assets/audio/${file}`);
    expect(answer.headers()['content-type'], file).toContain('audio');
  }
});
