import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { GAMES, SHELVES } from '../src/data/gamesList';
import { startGame } from './startGame';

/** Notes the keys the DOS emulator is sent, as "ctrl down". */
const recordKeys = async (page: Page) => {
  const frame = page.frames().find((candidate) => candidate.url().includes('/embed/dos.html'))!;
  await frame.evaluate(() => {
    const keys: string[] = [];
    Object.assign(window, { __keys: keys });
    window.addEventListener('message', ({ data }) => {
      if (data?.type === 'dos:key') keys.push(`${data.key} ${data.pressed ? 'down' : 'up'}`);
    });
  });
  return () => frame.evaluate(() => (window as unknown as { __keys: string[] }).__keys.splice(0));
};

test.describe('the touch controls', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, 'A mouse gets no touch controls');
    await page.goto('/games/doom');
  });

  test('hold a button for as long as the finger does', async ({ page }) => {
    await startGame(page);
    const keys = await recordKeys(page);

    const fire = (await page.getByRole('button', { name: 'Fire' }).boundingBox())!;
    await page.mouse.move(fire.x + fire.width / 2, fire.y + fire.height / 2);
    await page.mouse.down();
    await expect.poll(keys).toEqual(['ctrl down']);
    await page.mouse.up();
    await expect.poll(keys).toEqual(['ctrl up']);
  });

  test('steer without lifting the finger, diagonals too', async ({ page }) => {
    await startGame(page);
    const keys = await recordKeys(page);

    const { x, y, width } = (await page.getByRole('group', { name: 'Directions' }).boundingBox())!;
    const middle = width / 2;
    await page.mouse.move(x + middle, y + 10);
    await page.mouse.down();
    await expect.poll(keys).toEqual(['up down']);
    await page.mouse.move(x + width - 20, y + 20);
    await expect.poll(keys).toEqual(['right down']);
    await page.mouse.move(x + width - 10, y + middle);
    await expect.poll(keys).toEqual(['up up']);
    await page.mouse.up();
    await expect.poll(keys).toEqual(['right up']);
  });

  test('do nothing before the game starts', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Fire' })).toBeDisabled();
  });

  for (const [name, viewport] of Object.entries({
    portrait: { width: 390, height: 844 },
    'small portrait': { width: 360, height: 640 },
    landscape: { width: 844, height: 390 },
    'small landscape': { width: 667, height: 375 },
    tablet: { width: 820, height: 1180 },
  })) {
    for (const [slug, parts] of [
      // The picture, the directions, the game's buttons and Power off.
      ['doom', 8],
      ['minicraft', 9],
    ] as const)
      test(`fit beside the picture of ${slug} in ${name}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`/games/${slug}`);
        await startGame(page);

        const boxes = await page.evaluate(() =>
          [
            document.querySelector('[data-status] :is(iframe, canvas)')!,
            document.querySelector('[aria-label=Directions]')!,
            ...document.querySelectorAll('[data-status] button'),
          ]
            .map((element) => {
              const { left, top, right, bottom } = element.getBoundingClientRect();
              return {
                name: element.ariaLabel ?? element.textContent ?? '',
                left,
                top,
                right,
                bottom,
              };
            })
            .filter(({ left, right }) => right > left),
        );
        expect(boxes).toHaveLength(parts);
        for (const [index, box] of boxes.entries()) {
          expect(box.left, box.name).toBeGreaterThanOrEqual(0);
          expect(box.top).toBeGreaterThanOrEqual(0);
          expect(box.right).toBeLessThanOrEqual(viewport.width);
          expect(box.bottom).toBeLessThanOrEqual(viewport.height);
          for (const other of boxes.slice(index + 1)) {
            const apart =
              box.right <= other.left + 1 ||
              other.right <= box.left + 1 ||
              box.bottom <= other.top + 1 ||
              other.bottom <= box.top + 1;
            expect(apart, JSON.stringify([box, other])).toBe(true);
          }
        }
        // Big enough to play on.
        expect(boxes[0].right - boxes[0].left).toBeGreaterThan(220);
        expect(boxes[1].right - boxes[1].left).toBeGreaterThan(90);
      });
  }
});

test.describe('a console game', () => {
  const canvas = (page: Page) => page.locator('[data-status] canvas');
  const picture = (page: Page) =>
    canvas(page).evaluate((element: HTMLCanvasElement) => element.toDataURL());

  /** Waits for a title screen: a picture of something, that stands still. */
  const titleScreen = async (page: Page) => {
    let last = '';
    const isStill = async () => {
      const before = last;
      last = await picture(page);
      return last === before && last.length > 2000;
    };
    await expect.poll(isStill, { intervals: [1500], timeout: 20_000 }).toBe(true);
    return last;
  };

  // One for each emulator.
  for (const slug of ['shock-lobster', 'nova-the-squirrel'])
    test(`${slug} is played with the keyboard, and Escape powers it off`, async ({ page }) => {
      await page.goto(`/games/${slug}`);
      await startGame(page);
      await expect(canvas(page)).toBeFocused();
      const title = await titleScreen(page);

      await page.keyboard.press('Enter', { delay: 100 });
      await expect.poll(() => picture(page)).not.toBe(title);
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL(/\/games$/);
    });

  for (const slug of ['ucity', 'nova-the-squirrel'])
    test(`${slug} keeps what it saves`, async ({ page }) => {
      const key = `game-save:${slug}`;
      const save = () => page.evaluate((key) => localStorage.getItem(key), key);
      await page.goto(`/games/${slug}`);
      await startGame(page);
      await expect.poll(save, { timeout: 15_000 }).toBeTruthy();

      // The cartridge comes back as it was left: a mark in its last byte is still there.
      await page.goto('/games');
      await page.evaluate((key) => {
        const bytes = atob(localStorage.getItem(key)!);
        localStorage.setItem(key, btoa(`${bytes.slice(0, -1)}\x5a`));
      }, key);
      const marked = await save();
      await page.goto(`/games/${slug}`);
      await startGame(page);
      await page.waitForTimeout(6000);
      expect(await save()).toBe(marked);
    });

  for (const slug of ['grimlight', 'annalog'])
    test(`${slug} makes sound at the volume of the site`, async ({ page }) => {
      await page.addInitScript(() => {
        const heard = { peak: 0, volume: -1 };
        Object.assign(window, { __heard: heard });
        /* oxlint-disable typescript/unbound-method -- called on the node they came from */
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
          const samples = this.buffer?.getChannelData(0) ?? [];
          for (const sample of samples) heard.peak = Math.max(heard.peak, Math.abs(sample));
          return start.apply(this, args);
        };
        const connect = GainNode.prototype.connect as (...args: unknown[]) => unknown;
        GainNode.prototype.connect = function (this: GainNode, ...args: unknown[]) {
          heard.volume = this.gain.value;
          return connect.apply(this, args);
        } as typeof GainNode.prototype.connect;
        /* oxlint-enable typescript/unbound-method */
        localStorage.setItem('sorosfebria-volume', '0.25');
      });
      await page.goto(`/games/${slug}`);
      await startGame(page);

      type Heard = Window & { __heard: { peak: number; volume: number } };
      const heard = () => page.evaluate(() => (window as unknown as Heard).__heard);
      await expect
        .poll(async () => (await heard()).peak, { timeout: 15_000 })
        .toBeGreaterThan(0.01);
      const { peak, volume } = await heard();
      expect(peak).toBeLessThanOrEqual(1);
      expect(volume).toBe(0.25);
    });

  test('that does not load says so, and can be tried again', async ({ page }) => {
    await page.route('**/ucity.gbc.gz', (route) => route.fulfill({ status: 500 }));
    await page.goto('/games/ucity');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByText('No signal')).toBeVisible();

    await page.unroute('**/ucity.gbc.gz');
    await page.getByRole('button', { name: 'Try again' }).click();
    await startGame(page);
  });
});

test('the shelves can be filtered by platform', async ({ page }) => {
  await page.goto('/games');
  const cards = page.getByRole('link', { name: /^Play / });
  const all = await cards.count();

  let onShelves = 0;
  for (const { tab, title } of SHELVES) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(new RegExp(`^${title} \\d+$`));
    onShelves += await cards.count();
  }
  expect(onShelves).toBe(all);
});

test('every game has its file and its picture', async ({ request }) => {
  const missing = [];
  for (const game of GAMES) {
    const file = game.platform === 'dos' ? game.bundleUrl : game.romUrl;
    for (const url of [file, `/assets/games/screens/${game.slug}.webp`]) {
      if (!(await request.head(url)).ok()) missing.push(url);
    }
  }
  expect(missing).toEqual([]);
});

for (const isSignedIn of [true, false]) {
  const name = isSignedIn ? 'an account keeps' : 'a guest does not keep';
  test(`${name} the game it started`, async ({ page }) => {
    const user = { id: 'u1', name: 'Player One', email: 'player@example.com' };
    await page.route('**/api/auth/get-session', (route) =>
      route.fulfill({ json: isSignedIn ? { user, session: { id: 's1', userId: 'u1' } } : null }),
    );
    const recorded: unknown[] = [];
    await page.route('**/api/trpc/**', (route) => {
      const names = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
      names.forEach((procedure, index) => {
        if (procedure === 'games.recordPlay')
          recorded.push(route.request().postDataJSON()[String(index)]);
      });
      return route.fulfill({ json: names.map(() => ({ result: { data: null } })) });
    });

    const session = page.waitForResponse('**/api/auth/get-session');
    await page.goto('/games/dig');
    await session;
    expect(recorded).toEqual([]);
    await startGame(page);
    await page.waitForTimeout(500);
    expect(recorded).toEqual(isSignedIn ? [{ slug: 'dig' }] : []);
  });
}
