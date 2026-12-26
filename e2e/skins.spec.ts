import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { SKIN_ARCHIVE } from './skinFixture';

const TRACK = {
  source: 'audio',
  id: 't',
  name: 'Track 1',
  url: '/assets/audio/Xbox 360 Initial Setup.mp3',
  duration: 10,
};

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, 'a phone has no room for the skin picker');
});

/** The player on /music, with every archived skin replaced by the one drawn for this. */
const openPlayer = async (page: Page, archive: 'up' | 'down' = 'up') => {
  const host = new URL(test.info().project.use.baseURL!).host;
  await page.route(
    (url) => url.host !== host,
    (route) => route.abort(),
  );
  await page.route('https://archive.org/cors/**/*.wmz', (route) =>
    archive === 'up'
      ? route.fulfill({ body: SKIN_ARCHIVE, headers: { 'access-control-allow-origin': '*' } })
      : route.fulfill({ status: 503 }),
  );
  await page.route('**/api/trpc/**', async (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    await route.fulfill({
      json: procedures.map((name) => ({
        result: { data: name === 'audio.getCatalog' ? [TRACK] : null },
      })),
    });
  });
  await page.goto('/music');
  await expect(player(page).getByRole('button', { name: 'Play', exact: true })).toBeVisible({
    timeout: 15_000,
  });
};

const player = (page: Page) => page.locator('[class*="playerWindow"]');
const gallery = (page: Page) => page.getByRole('region', { name: 'Player skins' });

const pick = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'More skins' }).click();
  await gallery(page).getByRole('searchbox').fill(name);
  await gallery(page).getByRole('button', { name, exact: true }).click();
};

test('a skin from the Archive is drawn, plays and is remembered', async ({ page }) => {
  // The content policy only reports for now, so breaking it would not show.
  const violations: string[] = [];
  await page.exposeFunction('recordViolation', (what: string) => violations.push(what));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const { recordViolation } = window as unknown as {
        recordViolation: (what: string) => void;
      };
      recordViolation(`${event.effectiveDirective}: ${event.blockedURI}`);
    });
  });

  await openPlayer(page);
  // The Archive drops a file now and then. Once is not the end of it.
  await page.route('https://archive.org/cors/**/*.wmz', (route) => route.abort(), { times: 1 });
  await pick(page, 'Gorillaz');
  await expect(gallery(page).getByRole('button', { pressed: true })).toHaveAccessibleName(
    'Gorillaz',
  );

  const canvas = page.locator('[class*="WMPCanvas_canvas__"]');
  await expect(canvas).toHaveCSS('width', '240px');
  await expect(canvas).toHaveCSS('height', '120px');
  // The panel no script will ever open is not left lying over the player.
  await expect(canvas.locator('[style*="z-index: 5"]')).toHaveCount(0);

  // By pointer: a decoration lies over both buttons.
  await player(page).getByRole('button', { name: 'Play', exact: true }).click();
  await player(page).getByRole('button', { name: 'Pause', exact: true }).click();

  await page.reload();
  await expect(canvas).toHaveCSS('width', '240px', { timeout: 15_000 });
  expect(violations).toEqual([]);
});

test('the gallery credits its source and gives focus back', async ({ page }) => {
  await openPlayer(page);
  const more = page.getByRole('button', { name: 'More skins' });
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(gallery(page).getByRole('button', { name: 'Headspace', exact: true })).toBeFocused();
  await expect(gallery(page).getByRole('link')).toHaveAttribute(
    'href',
    'https://archive.org/details/windows-media-player-skins-archive',
  );

  await gallery(page).getByRole('searchbox').fill('no such skin');
  await expect(gallery(page).getByText('No skin has that name')).toBeVisible();

  // Escape leaves the field first, then the gallery, and the player stays.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(gallery(page)).toHaveCount(0);
  await expect(more).toBeFocused();
  await expect(player(page)).toBeVisible();
});

test('the wardrobe is walked with the arrow keys, page after page', async ({ page }) => {
  await openPlayer(page);
  await page.getByRole('button', { name: 'More skins' }).click();
  await gallery(page).getByRole('button', { name: 'Next category' }).click();
  await expect(gallery(page).getByRole('heading', { name: 'Games' })).toBeVisible();
  await expect(gallery(page).getByRole('status')).toHaveText(/^Page 1 of /);

  // Off the right edge is the next page, in the same row, and back again.
  const tile = (index: number) => gallery(page).locator(`[data-tile="${index}"]`);
  await tile(4).focus();
  await page.keyboard.press('ArrowUp');
  await expect(tile(1)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect(tile(5)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(gallery(page).getByRole('status')).toHaveText(/^Page 2 of /);
  await expect(tile(3)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(gallery(page).getByRole('status')).toHaveText(/^Page 1 of /);
  await expect(tile(5)).toBeFocused();
});

test('the player keeps working while a skin does not arrive', async ({ page }) => {
  await openPlayer(page, 'down');
  await pick(page, 'Gorillaz');
  // The screen has a status line of its own, for the music.
  const status = player(page).getByRole('status').filter({ hasText: 'Archive' });
  await expect(status).toHaveText('The Internet Archive did not send Gorillaz');
  await player(page).getByRole('button', { name: 'Play', exact: true }).click();
  await expect(player(page).getByRole('button', { name: 'Pause', exact: true })).toBeVisible();

  // Remembered, and still out of reach: the default stands in.
  await page.reload();
  await expect(player(page).getByRole('button', { name: 'Play', exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(status).toHaveText('The Internet Archive did not send Gorillaz');

  await page.getByRole('group', { name: 'Player skin' }).getByText('Cerulean').click();
  await expect(status).toHaveCount(0);
  await expect(page.locator('[class*="WMPCanvas_canvas__"]')).toHaveCSS('width', '237px');
});
