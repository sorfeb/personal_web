import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The button prompts along the bottom of a screen, clicked instead of pressed. */

const TRACKS = ['One', 'Two'].map((name) => ({
  source: 'spotify-embed',
  id: name,
  name,
  artist: 'Somebody',
  spotifyUri: `spotify:track:${name}`,
  spotifyUrl: `https://open.spotify.com/track/${name}`,
}));
const ANSWERS: Record<string, unknown> = {
  'spotify.getPlaylists': { items: [{ id: 'p1', name: 'Road songs' }] },
  'spotify.getPlaylistTracks': TRACKS,
};

test.beforeEach(async ({ page, baseURL }) => {
  await page.route(
    (url) => url.origin !== new URL(baseURL!).origin,
    (route) => route.abort(),
  );
  await page.route('**/api/trpc/**', (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    return route.fulfill({
      json: procedures.map((name) => ({ result: { data: ANSWERS[name] ?? null } })),
    });
  });
});

test('/card: Select opens the lit row, Back leaves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have a tab bar instead');
  await page.goto('/card');
  await page.getByRole('menuitem', { name: 'About Me' }).hover();
  await page.getByRole('button', { name: 'Select' }).click();
  await expect(page.locator('#gc-about')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL('/');
});

const openPlaylist = async (page: Page) => {
  await page.goto('/my-playlists');
  await page.getByRole('button', { name: 'Load Road songs' }).click({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Somebody - Two' })).toBeVisible();
};

test('/my-playlists: Back closes the playlist, then the page', async ({ page }) => {
  await openPlaylist(page);
  const back = page.getByRole('button', { name: 'Back', exact: true });
  await back.click();
  await expect(page.getByRole('button', { name: 'Load Road songs' })).toBeVisible();
  await back.click();
  await expect(page).toHaveURL('/');
});

test('/my-playlists: every row can be read', async ({ page }) => {
  await openPlaylist(page);
  const contrasts = await page.getByRole('button', { name: /^Somebody - / }).evaluateAll((rows) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    /** What the colours come to, painted one over the other. */
    const luminance = (...colours: string[]) => {
      for (const colour of colours) {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return rows.flatMap((row) => {
      const { color, backgroundImage } = getComputedStyle(row);
      // Both ends of the gradient.
      return (backgroundImage.match(/rgba?\([^)]*\)/g) ?? []).map((stop) => {
        const [light, dark] = [luminance(stop), luminance(stop, color)].sort((a, b) => b - a);
        return (light + 0.05) / (dark + 0.05);
      });
    });
  });
  expect(contrasts).toHaveLength(4);
  for (const contrast of contrasts) expect(contrast).toBeGreaterThanOrEqual(4.5);
});
