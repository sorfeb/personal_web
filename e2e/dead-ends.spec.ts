import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Whatever goes wrong, a visitor is told so and has a way on. */

const PLAYLISTS = { items: [{ id: 'p1', name: 'Road songs' }] };
const ARTICLES = [
  {
    title: 'Hello',
    link: 'https://example.com',
    pubDate: '2026-01-01',
    contentSnippet: '',
    coverImage: null,
  },
];
const ROOM = { messages: [], nextCursor: null };

/** Answers tRPC batches here, since the suite runs without a database. */
const mockApi = async (page: Page, answers: Record<string, unknown>) => {
  const api = { down: false, answers };
  await page.route('**/api/auth/get-session', (route) => route.fulfill({ json: null }));
  await page.route('**/api/trpc/**', (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    if (api.down) return route.fulfill({ status: 500, body: 'down' });
    return route.fulfill({
      json: procedures.map((name) => ({ result: { data: api.answers[name] ?? null } })),
    });
  });
  return api;
};

test('an unknown address says so and leads home', async ({ page }) => {
  await mockApi(page, {});
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle(/^Page not found/);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to the dashboard' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
});

test.describe('a page that breaks', () => {
  /** A list with a hole in it, which the page cannot draw. */
  const breakPage = async (page: Page) => {
    const api = await mockApi(page, { 'spotify.getPlaylists': { items: [null] } });
    await page.goto('/my-playlists');
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible({
      timeout: 15_000,
    });
    return api;
  };

  test('can be tried again', async ({ page }) => {
    const api = await breakPage(page);
    api.answers['spotify.getPlaylists'] = PLAYLISTS;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('button', { name: 'Load Road songs' })).toBeVisible();
  });

  test('can be left', async ({ page }) => {
    await breakPage(page);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
  });
});

for (const { route, procedure, answer, failure, content } of [
  {
    route: '/my-playlists',
    procedure: 'spotify.getPlaylists',
    answer: PLAYLISTS,
    failure: 'The playlists could not be loaded.',
    content: 'Road songs',
  },
  {
    route: '/blog',
    procedure: 'blog.getMediumFeed',
    answer: ARTICLES,
    failure: 'The articles could not be loaded.',
    content: 'Hello',
  },
  {
    route: '/chatroom',
    procedure: 'messages.listByRoom',
    answer: ROOM,
    failure: 'The messages could not be loaded.',
    content: 'No messages yet. Be the first to say something!',
  },
]) {
  test(`${route} says when it could not load, and tries again`, async ({ page }) => {
    const api = await mockApi(page, { [procedure]: answer });
    api.down = true;
    await page.goto(route);
    // The API client retries for about seven seconds before it gives up.
    const alert = page.getByRole('alert').filter({ hasText: failure });
    await expect(alert).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('0 of 0')).toHaveCount(0);

    api.down = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText(content).first()).toBeVisible();
    await expect(alert).toHaveCount(0);
  });
}
