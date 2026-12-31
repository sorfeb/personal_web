import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/*
 * The suite runs without a database, so both the session and the tRPC answers are
 * served here. Who may delete what is the server's rule; these check what the
 * page offers and what it asks for.
 */

const PEOPLE = { ada: 'Ada Marsh', bo: 'Bo Tanaka', cy: 'Cy Okafor' };
type Person = keyof typeof PEOPLE;

const PAGE_SIZE = 50;

const message = (id: string, author: Person, text: string) => ({
  id,
  text,
  createdAt: '2026-03-14T10:30:00.000Z',
  roomId: 'room',
  authorId: author,
  author: { id: author, name: PEOPLE[author], image: null },
});

interface Options {
  viewer?: Person;
  canModerate?: boolean;
  failDelete?: boolean;
  /** Extra messages above the usual three. */
  older?: number;
}

/** Serves a small transcript and records every delete the page asks for. */
const openChat = async (
  page: Page,
  { viewer, canModerate, failDelete, older = 0 }: Options = {},
) => {
  const room = {
    messages: [
      ...Array.from({ length: older }, (_, i) => message(`old${i}`, 'bo', `Older ${i}`)),
      message('m1', 'ada', 'First! The blades bring back memories.'),
      message('m2', 'bo', 'That startup sound is perfect.'),
      message('m3', 'ada', 'Does the DOS page take a controller?'),
    ],
    deletes: [] as string[],
    down: false,
  };

  await page.route('**/api/auth/**', (route) => {
    const now = new Date().toISOString();
    return route.fulfill({
      json: viewer
        ? {
            session: {
              id: 's',
              userId: viewer,
              expiresAt: '2030-01-01T00:00:00.000Z',
              token: 't',
              createdAt: now,
              updatedAt: now,
            },
            user: {
              id: viewer,
              name: PEOPLE[viewer],
              email: `${viewer}@example.com`,
              emailVerified: true,
              createdAt: now,
              updatedAt: now,
            },
          }
        : null,
    });
  });

  await page.route('**/api/trpc/**', async (route) => {
    const request = route.request();
    const procedures = new URL(request.url()).pathname.split('/').pop()!.split(',');
    const inputs =
      request.method() === 'POST'
        ? request.postDataJSON()
        : JSON.parse(new URL(request.url()).searchParams.get('input') ?? '{}');
    if (room.down && procedures.includes('messages.listByRoom')) {
      await route.fulfill({ status: 500, body: 'down' });
      return;
    }

    const answers = procedures.map((name, index) => {
      if (name === 'messages.deleteOwn' || name === 'messages.softDelete') {
        const { id } = inputs[index];
        room.deletes.push(`${name} ${id}`);
        if (failDelete) {
          return {
            error: {
              message: 'Message not found',
              code: -32004,
              data: { code: 'NOT_FOUND', httpStatus: 404 },
            },
          };
        }
        room.messages = room.messages.filter((m) => m.id !== id);
        return { result: { data: { id, roomId: 'room' } } };
      }

      // The newest page first, as the server does it.
      const cursor = room.messages.findIndex((m) => m.id === inputs[index]?.cursor);
      const upTo = room.messages.slice(0, cursor === -1 ? undefined : cursor);
      const pageMessages = upTo.slice(-PAGE_SIZE);
      const data: Record<string, unknown> = {
        'messages.listByRoom': {
          messages: pageMessages,
          canModerate: Boolean(canModerate),
          nextCursor: upTo.length > PAGE_SIZE ? pageMessages[0].id : undefined,
        },
        'rooms.list': [],
        'achievements.merge': { unlockedIds: [] },
      };
      return { result: { data: data[name] ?? null } };
    });

    await route.fulfill({ json: answers });
  });

  await page.goto('/chatroom');
  await expect(page.getByText('That startup sound is perfect.')).toBeVisible();
  return room;
};

const deleteButtons = (page: Page) => page.getByRole('button', { name: /delete/i });

test('a guest reads the conversation and is offered sign-in', async ({ page }) => {
  const room = await openChat(page);

  await expect(page.getByText('Does the DOS page take a controller?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(deleteButtons(page)).toHaveCount(0);

  // The transcript keeps refreshing for them.
  room.messages = [...room.messages, message('m4', 'cy', 'Arrived after the page did.')];
  await expect(page.getByText('Arrived after the page did.')).toBeVisible({ timeout: 8000 });
});

test('a signed-in visitor gets no control over other people', async ({ page }) => {
  await openChat(page, { viewer: 'cy' });

  await expect(page.getByRole('textbox', { name: 'Message input' })).toBeVisible();
  await expect(deleteButtons(page)).toHaveCount(0);
});

test('an author deletes their own message with two key presses', async ({ page }) => {
  const room = await openChat(page, { viewer: 'ada' });
  await expect(deleteButtons(page)).toHaveCount(2);

  const first = page.getByRole('button', { name: 'Delete your message' }).first();
  await expect(first).toHaveAccessibleDescription('First! The blades bring back memories.');
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Confirm delete your message' })).toBeFocused();
  expect(room.deletes).toEqual([]);
  await page.keyboard.press('Enter');

  await expect(page.getByText('First! The blades bring back memories.')).toBeHidden();
  expect(room.deletes).toEqual(['messages.deleteOwn m1']);
  // Focus lands on the next control rather than falling to the page.
  await expect(page.getByRole('button', { name: 'Delete your message' })).toBeFocused();

  // With none left, the transcript itself takes it.
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Messages' })).toBeFocused();
  await expect(deleteButtons(page)).toHaveCount(0);
});

test('one gesture never deletes', async ({ page }) => {
  const room = await openChat(page, { viewer: 'ada' });
  const first = page.getByRole('button', { name: /delete your message/i }).first();

  // Held Enter.
  await first.focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(first).toHaveAccessibleName('Confirm delete your message');

  // Leaving disarms.
  await page.keyboard.press('Tab');
  await expect(first).toHaveAccessibleName('Delete your message');

  await first.dblclick();
  await expect(first).toHaveAccessibleName('Confirm delete your message');
  await page.keyboard.press('Escape');
  // The cancel uses the key up: the page must still be here after its exit delay.
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/chatroom/);
  await expect(first).toHaveAccessibleName('Delete your message');
  expect(room.deletes).toEqual([]);
});

test('the owner can delete anyone, and their own as an author', async ({ page, isMobile }) => {
  const room = await openChat(page, { viewer: 'cy', canModerate: true });
  await expect(deleteButtons(page)).toHaveCount(3);

  const button = page.getByRole('button', { name: 'Delete message from Bo Tanaka' });
  const confirm = page.getByRole('button', { name: 'Confirm delete message from Bo Tanaka' });
  if (isMobile) {
    await button.tap();
    await confirm.tap();
  } else {
    await button.click();
    await confirm.click();
  }

  await expect(page.getByText('That startup sound is perfect.')).toBeHidden();
  expect(room.deletes).toEqual(['messages.softDelete m2']);
});

test('the owner uses the author route on their own message', async ({ page }) => {
  const room = await openChat(page, { viewer: 'bo', canModerate: true });

  await page.getByRole('button', { name: 'Delete your message' }).click();
  await page.getByRole('button', { name: 'Confirm delete your message' }).click();

  await expect(page.getByText('That startup sound is perfect.')).toBeHidden();
  expect(room.deletes).toEqual(['messages.deleteOwn m2']);
});

test('a failed delete says so and keeps the message', async ({ page }) => {
  const room = await openChat(page, { viewer: 'bo', failDelete: true });

  await page.getByRole('button', { name: 'Delete your message' }).click();
  const refreshed = page.waitForRequest(/messages\.listByRoom/);
  await page.getByRole('button', { name: 'Confirm delete your message' }).click();

  await expect(page.getByText('Could not delete: Message not found')).toBeVisible();
  await refreshed;
  await expect(page.getByText('That startup sound is perfect.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete your message' })).toBeFocused();
  expect(room.deletes).toEqual(['messages.deleteOwn m2']);
});

test('a controller confirms with two presses of A', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Gamepad support is desktop-layout only.');
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const pad = {
      id: 'test',
      index: 0,
      mapping: 'standard',
      connected: true,
      buttons,
      axes: [0, 0],
    };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    Object.assign(window, {
      __pressA: (pressed: boolean) => {
        buttons[0] = { pressed, value: Number(pressed) };
      },
    });
  });
  const room = await openChat(page, { viewer: 'bo' });
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));

  // The pad is read once per frame, so wait for frames: a slow machine can go
  // longer than any fixed delay without drawing one.
  const pressA = () =>
    page.evaluate(async () => {
      const press = (window as unknown as { __pressA: (pressed: boolean) => void }).__pressA;
      for (const pressed of [true, false]) {
        press(pressed);
        for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    });

  await page.getByRole('button', { name: 'Delete your message' }).focus();
  await pressA();
  await expect(page.getByRole('button', { name: 'Confirm delete your message' })).toBeFocused();
  await pressA();

  await expect(page.getByText('That startup sound is perfect.')).toBeHidden();
  expect(room.deletes).toEqual(['messages.deleteOwn m2']);
});

test('the title, the newest message and the sign-in button share the first screen', async ({
  page,
}) => {
  await openChat(page, { older: 40 });
  // Long enough for a smooth scroll to finish.
  await page.waitForTimeout(1000);

  for (const part of [
    page.getByRole('heading', { name: 'Chat', exact: true }),
    page.getByText('Does the DOS page take a controller?'),
    page.getByRole('button', { name: 'Sign in with GitHub' }),
  ])
    await expect(part).toBeInViewport({ ratio: 1 });
});

test('messages in a row share one name, and every date has its year', async ({ page }) => {
  // Three from Bo on top of the usual Ada, Bo, Ada.
  await openChat(page, { older: 3 });
  const rows = page.locator('[data-message]');
  await expect(rows).toHaveCount(6);
  await expect(page.locator('[data-message][data-continued]')).toHaveCount(2);
  await expect(rows.first()).toContainText('Bo Tanaka');
  await expect(rows.first()).toContainText('Mar 14, 2026');
  // Still there for a screen reader.
  await expect(rows.nth(1)).toContainText('Bo Tanaka');
});

test('older messages arrive above without moving what is being read', async ({ page }) => {
  const room = await openChat(page, { older: 60 });
  const transcript = page.getByRole('region', { name: 'Messages' });
  const showOlder = page.getByRole('button', { name: 'Show older messages' });
  await expect(page.locator('[data-message]')).toHaveCount(PAGE_SIZE);
  // Let the opening scroll to the newest message finish.
  await page.waitForTimeout(1000);

  await showOlder.focus();
  await transcript.evaluate((element) => element.scrollTo({ top: 0, behavior: 'instant' }));
  const firstShown = page.getByText('Older 13', { exact: true });
  const before = (await firstShown.boundingBox())!.y;

  room.down = true;
  await page.keyboard.press('Enter');
  await expect(page.getByText('Those could not be loaded.')).toBeVisible({ timeout: 20_000 });
  await expect(firstShown).toBeVisible();
  room.down = false;

  await showOlder.click();
  await expect(page.locator('[data-message]')).toHaveCount(63);
  await expect(page.getByText('Older 0', { exact: true })).toBeAttached();
  // The button's own row is gone, so allow for its height.
  expect(Math.abs((await firstShown.boundingBox())!.y - before)).toBeLessThan(80);
  await expect(showOlder).toHaveCount(0);
  await expect(transcript).toBeFocused();
});

test('a failed load can be tried again, and a missed refresh keeps the transcript', async ({
  page,
}) => {
  // React Query retries for several seconds before it gives up.
  test.slow();
  const room = await openChat(page);
  room.down = true;
  await page.waitForRequest(/messages\.listByRoom/, { timeout: 8000 });
  await page.waitForTimeout(9000);
  await expect(page.getByText('That startup sound is perfect.')).toBeVisible();

  await page.reload();
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible({ timeout: 20_000 });
  room.down = false;
  await retry.click();
  await expect(page.getByText('That startup sound is perfect.')).toBeVisible();
});
