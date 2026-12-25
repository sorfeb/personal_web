import { expect, test } from '@playwright/test';

/*
 * What the API answers to requests the site itself never makes. No database is
 * needed: each of these has to be turned away before one is asked.
 */

test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'No page involved, so once is enough');
});

test('only the auth endpoints the site uses exist', async ({ request, baseURL }) => {
  const headers = { origin: new URL(baseURL!).origin };

  for (const path of ['update-user', 'link-social', 'get-access-token', 'sign-up/email']) {
    const response = await request.post(`/api/auth/${path}`, { headers, data: {} });
    expect(response.status(), path).toBe(404);
  }

  const session = await request.get('/api/auth/get-session');
  expect(session.status()).toBe(200);
  expect(await session.json()).toBeNull();
});

test('a batch has a size limit', async ({ request }) => {
  const batchOf = (size: number) =>
    request.get(`/api/trpc/${Array(size).fill('audio.getCatalog').join(',')}?batch=1&input={}`);

  expect((await batchOf(10)).status()).toBe(200);
  expect((await batchOf(11)).status()).toBe(400);
});

test('a failure does not tell the visitor its cause', async ({ request }) => {
  // The suite has no Spotify credentials, so this one always fails.
  const response = await request.get('/api/trpc/spotify.getPlaylists');
  expect(response.status()).toBe(500);
  expect((await response.json()).error.message).toBe(
    'Something went wrong. Please try again later.',
  );
});
