import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const song = (name: string, youtubeVideoId: string) => ({
  source: 'youtube',
  id: name,
  name,
  artist: 'Somebody',
  youtubeVideoId,
  imageUrl: `https://i.ytimg.com/vi/${youtubeVideoId}/maxresdefault.jpg`,
});

/**
 * Stands in for YouTube, which this suite never contacts. A song called `refused`
 * is blocked by its owner, `slow` waits for the test, and the rest play.
 */
const YOUTUBE = `
  window.__players = 0;
  window.YT = { Player: function (el, { events }) {
    window.__players += 1;
    const say = (data) => events.onStateChange({ data });
    let song;
    const start = () => {
      if (song === 'refused') return setTimeout(() => events.onError({ data: 150 }), 50);
      say(3);
      window.__start = () => say(1);
      if (song !== 'slow') setTimeout(window.__start, 50);
    };
    // The real one replaces the element with a frame, which can take focus.
    el.replaceWith(Object.assign(document.createElement('iframe'), { id: 'youtube' }));
    const player = {
      getDuration: () => 100, getCurrentTime: () => 1, setVolume() {}, seekTo() {},
      playVideo: start, pauseVideo: () => say(2),
      cueVideoById(id) { song = id; say(5); },
      loadVideoById(id) { song = id; start(); },
    };
    setTimeout(() => events.onReady({ target: player }));
    return player;
  } };
  window.onYouTubeIframeAPIReady();`;

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** Opens the player with the dashboard's music button. */
const openPlayer = async (page: Page, songs: object[]) => {
  const host = new URL(test.info().project.use.baseURL!).host;
  await page.route(
    (url) => url.host !== host,
    (route) => route.abort(),
  );
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: YOUTUBE }),
  );
  await page.route('https://i.ytimg.com/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: PIXEL }),
  );
  await page.route('**/api/trpc/**', async (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    await route.fulfill({
      json: procedures.map((name) => ({
        result: { data: name === 'audio.getYouTubePlaylist' ? songs : null },
      })),
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Show Music Player' }).click();
  await expect(control(page, 'Play')).toBeVisible({ timeout: 15_000 });
};

const player = (page: Page) => page.locator('[class*="playerWindow"]');
const control = (page: Page, name: string) =>
  player(page).getByRole('button', { name, exact: true });
const screen = (page: Page) => player(page).locator('[class*="WMPScreen_screen__"]');

test("the dashboard's button opens the songs, with the cover on the screen", async ({ page }) => {
  await openPlayer(page, [song('First', 'slow'), song('Second', 'b')]);
  await expect(screen(page).locator('img')).toHaveAttribute('src', /\/vi\/slow\//);
  await expect(screen(page)).toContainText('First · Somebody');

  await control(page, 'Play').click();
  await expect(screen(page)).toContainText('Buffering');
  await page.evaluate(() => (window as unknown as { __start: () => void }).__start());
  await expect(screen(page)).toContainText('First · Somebody');

  await control(page, 'Next').click();
  await expect(screen(page).locator('img')).toHaveAttribute('src', /\/vi\/b\//);
  await expect(screen(page)).toContainText('Second · Somebody');
});

test('a song its owner has blocked is skipped', async ({ page }) => {
  await openPlayer(page, [song('First', 'a'), song('Blocked', 'refused'), song('Third', 'c')]);
  await control(page, 'Play').click();
  await expect(control(page, 'Pause')).toBeVisible();
  await control(page, 'Next').click();
  await expect(screen(page)).toContainText('Third · Somebody');
  await expect(control(page, 'Pause')).toBeVisible();
});

test('it stops and says so when nothing plays', async ({ page }) => {
  await openPlayer(
    page,
    ['One', 'Two', 'Three', 'Four'].map((name) => song(name, 'refused')),
  );
  await control(page, 'Play').click();
  await expect(screen(page)).toContainText('YouTube is out of reach');
  await expect(control(page, 'Play')).toBeVisible();
});

test('the hidden YouTube player is never focused', async ({ page, isMobile }) => {
  test.skip(isMobile, 'there is no Tab key');
  await openPlayer(page, [song('First', 'a')]);
  await expect(page.locator('#youtube')).toBeAttached();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.id)).not.toBe('youtube');
  }
});

test('closing and opening it again keeps the same YouTube player', async ({ page }) => {
  await openPlayer(page, [song('First', 'a')]);
  await control(page, 'Play').click();
  await expect(control(page, 'Pause')).toBeVisible();
  await control(page, 'Close').click();
  await page.getByRole('button', { name: 'Show Music Player' }).click();
  await control(page, 'Play').click();
  await expect(control(page, 'Pause')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __players: number }).__players)).toBe(1);
});
