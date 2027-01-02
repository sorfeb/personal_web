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
  'audio.getCatalog': [
    { source: 'audio', id: 't1', name: 'Test', artist: 'Test', url: '/assets/audio/ps2_ding.wav' },
  ],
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

test('/games: Play opens the game being looked at, Back leaves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a phone a tap opens the game at once');
  await page.goto('/games');
  const shown = page.getByRole('complementary', { name: 'About this game' });
  await expect(shown).toContainText('DOOM');
  await page.getByRole('link', { name: /^Play Heretic/ }).focus();
  await expect(shown).toContainText('Heretic');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page).toHaveURL('/games/heretic');

  await page.goto('/games');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL('/');
});

test('/games: Enter plays the game shown before anything is chosen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a phone a tap opens the game at once');
  await page.goto('/games');
  await page.getByRole('tab', { name: 'GB', exact: true }).click();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/games/tobu-tobu-girl');
});

test('/projects: a row opens its project and closes the other', async ({ page }) => {
  await page.goto('/projects');
  const role = page.getByText('Creator and maintainer');
  await expect(role).toBeVisible();
  await page.getByRole('button', { name: /^Pacilflix/ }).click();
  await expect(page.getByText('Netflix-inspired')).toBeVisible();
  await expect(role).toBeHidden();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL('/');
});

for (const route of [
  '/photos',
  '/media',
  '/about',
  '/chatroom',
  '/digital-gems',
  '/blog',
  '/changelog',
  '/design-system',
  '/no-such-page',
])
  test(`${route}: Back leaves`, async ({ page }) => {
    await page.goto(route);
    // Server-rendered, so it can be clicked before it does anything.
    await expect(async () => {
      if (new URL(page.url()).pathname === route)
        await page.getByRole('button', { name: 'Back', exact: true }).click({ timeout: 1000 });
      await expect(page).toHaveURL('/', { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
  });

test('/card: a certificate opens on its issuer’s site', async ({ page }) => {
  await page.goto('/card');
  await expect(
    page.getByRole('link', { name: /^Belajar Dasar AI/, includeHidden: true }),
  ).toHaveAttribute('href', /^https:\/\/www\.dicoding\.com\/certificates\//);
});

test('/card: a popover outlives a late scroll event, and closes when its word moves', async ({
  page,
  isMobile,
}) => {
  await page.goto('/card');
  if (!isMobile) await page.getByRole('menuitem', { name: 'About Me' }).click();
  const word = page.locator('#gc-about button[data-concept-ui]').first();
  const popover = page.getByRole('dialog');
  await expect(async () => {
    await word.click();
    await expect(popover).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await page.evaluate(() => document.dispatchEvent(new Event('scroll')));
  await page.waitForTimeout(300);
  await expect(popover).toBeVisible();

  await word.evaluate((element) => {
    for (let box = element.parentElement; box; box = box.parentElement) box.scrollTop += 60;
  });
  await expect(popover).toBeHidden();
});

test('/music: the player is put away and brought back, and Back leaves', async ({ page }) => {
  await page.goto('/music');
  const player = page.locator('#wmp-player-portal').getByRole('button').first();
  await expect(player).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Hide player' }).click();
  await expect(player).toBeHidden();
  await page.getByRole('button', { name: 'Show player' }).click();
  await expect(player).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL('/');
});

test('/music: nothing to play, so nothing to show', async ({ page }) => {
  await page.route('**/api/trpc/**', (route) => route.abort());
  await page.goto('/music');
  await expect(page.getByRole('button', { name: 'Show player' })).toBeDisabled();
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
