import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { ROUTES } from './routes';
import { byClass } from './byClass';

/**
 * The dashboard, its pages and the way back, without a pointer.
 *
 * The controller is simulated: `navigator.getGamepads` is replaced before the
 * page loads and the test sets button values. Everything after that call is the
 * real input path.
 */
const PAD = {
  A: 0,
  B: 1,
  Y: 3,
  LB: 4,
  RB: 5,
  START: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;
type PadButton = keyof typeof PAD;
type Step = PadButton | (string & {});

type PadWindow = Window & {
  __pad: { axes: number[]; buttons: { pressed: boolean; touched: boolean; value: number }[] };
};

const connectPad = (page: Page) =>
  page.addInitScript(() => {
    const pad = {
      id: 'Simulated pad',
      // Slot 1 behind an empty slot 0, as a wireless receiver reports it.
      index: 1,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.assign(window, { __pad: pad });
    navigator.getGamepads = () => [null, pad as unknown as Gamepad];
    window.addEventListener('load', () => window.dispatchEvent(new Event('gamepadconnected')));
  });

/**
 * Runs inside the page: a round trip per change would turn a press into a hold on
 * a slow machine. The pad is read once per frame, so a press lasts at least one.
 */
const press = (page: Page, button: PadButton, holdMs = 80) =>
  page.evaluate(
    async ([index, ms]) => {
      const set = (value: 0 | 1) =>
        Object.assign((window as unknown as PadWindow).__pad.buttons[index], {
          pressed: value === 1,
          touched: value === 1,
          value,
        });
      const wait = (time: number) =>
        Promise.all([
          new Promise((resolve) => setTimeout(resolve, time)),
          new Promise((resolve) => requestAnimationFrame(resolve)),
        ]);
      set(1);
      await wait(ms);
      set(0);
      await wait(80);
    },
    [PAD[button], holdMs] as const,
  );

const pushRightStick = async (page: Page, y: number, holdMs: number) => {
  const set = (value: number) =>
    page.evaluate((next) => {
      (window as unknown as PadWindow).__pad.axes[3] = next;
    }, value);
  await set(y);
  await page.waitForTimeout(holdMs);
  await set(0);
};

/** The same journey on either device. */
const DEVICES = {
  controller: {
    down: 'DOWN',
    up: 'UP',
    left: 'LEFT',
    right: 'RIGHT',
    confirm: 'A',
    back: 'B',
    send: (page: Page, step: Step) => press(page, step as PadButton),
  },
  keyboard: {
    down: 'ArrowDown',
    up: 'ArrowUp',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    confirm: 'Enter',
    back: 'Escape',
    send: (page: Page, step: Step) => page.keyboard.press(step),
  },
} as const;

/** Waits until a smooth scroll has ended, however slow the machine: a press during one starts it over. */
const scrollSettled = (page: Page) =>
  page.evaluate(async (selector) => {
    const area = document.querySelector(selector)!;
    for (let still = 0, last = area.scrollTop; still < 6; last = area.scrollTop) {
      await new Promise(requestAnimationFrame);
      still = area.scrollTop === last ? still + 1 : 0;
    }
  }, byClass('window'));

/** Procedures whose page cannot take `null` for an answer. */
const LISTS = new Set(['blog.getMediumFeed', 'rooms.list']);

/** Answers tRPC batches and the session here, since the suite runs without a database. */
const mockApi = async (page: Page, answers: Record<string, unknown> = {}) => {
  await page.route('**/api/trpc/**', async (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    await route.fulfill({
      json: procedures.map((name) => ({
        result: { data: answers[name] ?? (LISTS.has(name) ? [] : null) },
      })),
    });
  });
  await page.route('**/api/auth/get-session', (route) =>
    route.fulfill({ json: answers.session ?? null }),
  );
};

const GUEST = {
  'user.getProfile': {
    id: null,
    name: 'Guest',
    avatar: 'guest_gamerpic.webp',
    gamerscore: 0,
    isGuest: true,
  },
  'user.getAvailableAvatars': [
    { id: '20001.png', name: '20001', path: '/assets/avatars/20001.png' },
  ],
};

const SONG = {
  'audio.getCatalog': [
    { id: 't1', title: 'Test', artist: 'Test', url: '/assets/audio/ps2_ding.wav', duration: 1 },
  ],
  'audio.getYouTubePlaylist': [],
};

const open = async (page: Page, route: string) => {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('load');
  // Written on mount, so its presence means the input router is listening.
  await page.waitForSelector('html[data-input]');
  await page.waitForTimeout(300);
};

const path = (page: Page) => new URL(page.url()).pathname;

const focusedText = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return null;
    return active.getAttribute('aria-label') ?? active.textContent;
  });

/** How far the tallest scroll area of the page has moved. */
const scrolled = (page: Page) =>
  page.evaluate(() =>
    Math.max(...[...document.querySelectorAll('*')].map((el) => Math.round(el.scrollTop))),
  );

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, 'controller and arrow keys belong to the desktop layout');
});

const BLADES = [
  { title: 'Gamercard', route: '/card' },
  { title: 'DOOM', route: '/games/doom' },
  { title: 'My Playlists', route: '/my-playlists' },
  { title: 'Blog', route: '/blog' },
  { title: 'Technologies', route: '/credits-tech' },
];

for (const [name, device] of Object.entries(DEVICES)) {
  test.describe(name, () => {
    test.beforeEach(async ({ page }) => {
      await connectPad(page);
      await mockApi(page, GUEST);
    });

    for (const [index, { title, route }] of BLADES.entries()) {
      test(`opens ${title}, the front card of blade ${index + 1}`, async ({ page }) => {
        await open(page, '/');
        for (let i = 0; i < index; i++) await device.send(page, device.down);
        await device.send(page, device.confirm);
        await expect.poll(() => path(page)).toBe(route);
      });
    }

    test('moving through the cards moves focus with them', async ({ page }) => {
      await open(page, '/');
      await device.send(page, device.right);
      expect(await focusedText(page)).toBe('About');
      await device.send(page, device.right);
      expect(await focusedText(page)).toBe('Certifications');
      await device.send(page, device.left);
      expect(await focusedText(page)).toBe('About');

      await device.send(page, device.confirm);
      await expect.poll(() => path(page)).toBe('/about');
    });

    test('changing blade focuses its front card', async ({ page }) => {
      await open(page, '/');
      await device.send(page, device.right);
      await device.send(page, device.down);
      expect(await focusedText(page)).toBe('DOOM');
      await device.send(page, device.up);
      expect(await focusedText(page)).toBe('Gamercard');
    });

    // A game goes back to the list of games; it has its own tests below.
    for (const route of [...ROUTES, '/no-such-page'].filter(
      (r) => r !== '/' && !r.startsWith('/games/'),
    )) {
      test(`${route} goes back to the dashboard`, async ({ page }) => {
        await open(page, route);
        await device.send(page, device.back);
        await expect.poll(() => path(page)).toBe('/');
      });
    }

    test('text below the last control still scrolls into view', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 420 });
      await open(page, '/about');
      for (let i = 0; i < 4; i++) await device.send(page, device.down);
      await expect.poll(() => scrolled(page)).toBeGreaterThan(100);
      for (let i = 0; i < 8; i++) {
        await device.send(page, device.up);
        await page.waitForTimeout(100);
      }
      await expect.poll(() => scrolled(page)).toBe(0);
    });

    test('down goes from row to row on /games', async ({ page }) => {
      await open(page, '/games');
      // One shelf: walking them all takes longer than a test has.
      await page.getByRole('tab', { name: 'GB', exact: true }).click();
      const cards = page.getByRole('link', { name: /^Play / });
      const rows = await cards.evaluateAll(
        (links) => new Set(links.map((link) => Math.round(link.getBoundingClientRect().top))).size,
      );
      const onCards = new Set<string>();
      const tops: number[] = [];
      const isOnCredits = () =>
        page.evaluate(
          (selector) => document.activeElement!.closest(selector) !== null,
          byClass('licenseNote'),
        );
      while (!(await isOnCredits()) && tops.length < 40) {
        await device.send(page, device.down);
        await scrollSettled(page);
        tops.push(
          await page.evaluate((selector) => {
            const area = document.querySelector(selector)!;
            return document.activeElement!.getBoundingClientRect().top + area.scrollTop;
          }, byClass('window')),
        );
        const text = await focusedText(page);
        const isCard = await page.evaluate(() =>
          document.activeElement!.matches('a[aria-label^="Play "]'),
        );
        if (isCard && text) onCards.add(text);
      }
      // Every row of games, then a licence link under them: never a neighbour in a row.
      // A press may only scroll, so the same card can be listed twice.
      expect(onCards.size).toBe(rows);
      // Down never goes up, but for the few pixels a selected card rises.
      for (const [index, top] of tops.slice(1).entries())
        expect(top).toBeGreaterThan(tops[index] - 10);
      expect(await isOnCredits()).toBe(true);
    });

    test('/card: the menu moves, opens a section and gives way to the popover', async ({
      page,
    }) => {
      await open(page, '/card');
      for (let i = 0; i < 3; i++) await device.send(page, device.down);
      expect(await focusedText(page)).toBe('About Me');
      await device.send(page, device.confirm);
      await expect(page.locator('#gc-about')).toBeVisible();

      const concept = page.locator('#gc-about button[data-concept-ui]').first();
      await concept.focus();
      await device.send(page, device.confirm);
      await expect(page.getByRole('dialog')).toBeVisible();

      // One press, one layer.
      await device.send(page, device.back);
      await expect(page.getByRole('dialog')).toBeHidden();
      await page.waitForTimeout(400);
      expect(path(page)).toBe('/card');

      await device.send(page, device.back);
      await expect.poll(() => path(page)).toBe('/');
    });

    test('back closes the picture, then the page', async ({ page }) => {
      await open(page, '/photos');
      await page
        .locator(`${byClass('grid')} button`)
        .first()
        .focus();
      await device.send(page, device.confirm);
      await expect(page.locator('dialog[open]')).toBeVisible();

      await device.send(page, device.back);
      await expect(page.locator('dialog[open]')).toBeHidden();
      await page.waitForTimeout(400);
      expect(path(page)).toBe('/photos');

      await device.send(page, device.back);
      await expect.poll(() => path(page)).toBe('/');
    });

    test('back closes the Guide and leaves the dashboard where it was', async ({ page }) => {
      await open(page, '/');
      await device.send(page, device.down);
      await page.getByRole('button', { name: 'Open profile for Guest' }).focus();
      await device.send(page, device.confirm);
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(500);

      // Down moves inside the Guide, not the blades behind it.
      await device.send(page, device.down);
      await device.send(page, device.down);
      const inGuide = await page.evaluate(
        () => !!document.activeElement?.closest('[role="dialog"], [class*="ackdrop"]'),
      );
      expect(inGuide).toBe(true);

      await device.send(page, device.back);
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(page.getByRole('tab', { name: 'Games' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    test('back closes the media player, then the page', async ({ page }) => {
      await page.route(/youtube\.com/, () => {});
      await mockApi(page, SONG);
      await open(page, '/music');
      const player = page.locator('[class*="playerWindow"]').first();
      await expect(player).toBeVisible({ timeout: 15_000 });

      await device.send(page, device.back);
      await expect(player).toBeHidden();
      await page.waitForTimeout(400);
      expect(path(page)).toBe('/music');

      await device.send(page, device.back);
      await expect.poll(() => path(page)).toBe('/');
    });

    test('an open player takes the input, a minimised one gives it back', async ({ page }) => {
      await page.route(/youtube\.com/, () => {});
      await mockApi(page, { ...GUEST, ...SONG });
      await open(page, '/');
      await page.getByRole('button', { name: 'Show Music Player' }).click();
      await expect(page.locator('[class*="playerWindow"]').first()).toBeVisible({
        timeout: 15_000,
      });
      const position = page.getByRole('tabpanel');

      await device.send(page, device.right);
      await expect(position).toContainText('1 of 5');

      await page.evaluate(() => localStorage.setItem('sorosfebria-wmp-minimized', 'true'));
      await open(page, '/');
      await page.getByRole('button', { name: 'Show Music Player' }).click();
      await expect(page.getByRole('button', { name: 'Restore player' })).toBeVisible({
        timeout: 15_000,
      });

      await device.send(page, device.right);
      await expect(position).toContainText('2 of 5');
      await device.send(page, device.confirm);
      await expect(page.getByRole('dialog', { name: 'Profile' })).toBeVisible();
      await page.waitForTimeout(300);
      await device.send(page, device.back);
      await expect.poll(() => path(page)).toBe('/');
      await expect(page.getByRole('button', { name: 'Restore player' })).toBeVisible();
    });
  });
}

test.describe('controller only', () => {
  test.beforeEach(async ({ page }) => {
    await connectPad(page);
    await mockApi(page, GUEST);
  });

  test('holding B powers DOOM off, and B again reaches the dashboard', async ({ page }) => {
    await open(page, '/games/doom');
    await press(page, 'A');
    await expect(page.locator('[data-status=running]')).toBeVisible({ timeout: 20_000 });
    await press(page, 'B');
    await page.waitForTimeout(400);
    expect(path(page)).toBe('/games/doom');

    // Well past the limit: a running game leaves a slow machine few frames to notice in.
    await press(page, 'B', 2000);
    await expect.poll(() => path(page)).toBe('/games');
    await page.waitForTimeout(300);
    await press(page, 'B');
    await expect.poll(() => path(page)).toBe('/');
  });

  test('B belongs to a Game Boy game, and holding Y powers it off', async ({ page }) => {
    await open(page, '/games/shock-lobster');
    await press(page, 'A');
    await expect(page.locator('[data-status=running]')).toBeVisible({ timeout: 20_000 });
    await press(page, 'B', 1500);
    await page.waitForTimeout(400);
    expect(path(page)).toBe('/games/shock-lobster');

    await press(page, 'Y', 2000);
    await expect.poll(() => path(page)).toBe('/games');
  });

  test('B leaves a game that was not started', async ({ page }) => {
    await open(page, '/games/doom');
    await press(page, 'B');
    await expect.poll(() => path(page)).toBe('/games');
  });

  test('Start opens the Guide', async ({ page }) => {
    await open(page, '/');
    await press(page, 'START');
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 });
    await press(page, 'B');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('the right stick scrolls the page', async ({ page }) => {
    await open(page, '/blog/busy-at-work-empty-on-github');
    await pushRightStick(page, 0.1, 300);
    expect(await scrolled(page)).toBe(0);
    await pushRightStick(page, 1, 400);
    expect(await scrolled(page)).toBeGreaterThan(100);
    await pushRightStick(page, -1, 1500);
    expect(await scrolled(page)).toBe(0);
  });

  test('the right stick scrolls the open section of /card', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await open(page, '/card');
    await press(page, 'DOWN');
    await pushRightStick(page, 1, 400);
    expect(await scrolled(page)).toBeGreaterThan(50);
  });
});

test.describe('keyboard only', () => {
  test.beforeEach(({ page }) => mockApi(page, GUEST));

  test('typing in the blog search is just typing', async ({ page }) => {
    await mockApi(page, {
      'blog.getMediumFeed': [
        { title: 'Hello', link: 'https://example.com', pubDate: '2026-01-01', content: '' },
      ],
    });
    await open(page, '/blog');
    const search = page.getByPlaceholder('Search articles...');
    await search.click();
    await page.keyboard.type('helo');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('l');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowDown');
    await expect(search).toHaveValue('hello');
    await expect(search).toBeFocused();

    // Escape leaves the field first, and the page second.
    await page.keyboard.press('Escape');
    await expect(search).not.toBeFocused();
    await page.waitForTimeout(400);
    expect(path(page)).toBe('/blog');
    await page.keyboard.press('Escape');
    await expect.poll(() => path(page)).toBe('/');
  });

  test('typing in the chat box is just typing', async ({ page }) => {
    await mockApi(page, {
      session: {
        user: { id: 'u1', name: 'Tester', email: 't@example.com' },
        session: { id: 's1', userId: 'u1', expiresAt: '2999-01-01T00:00:00.000Z' },
      },
      'messages.listByRoom': { messages: [] },
    });
    await open(page, '/chatroom');
    const box = page.getByRole('textbox', { name: 'Message input' });
    await box.click();
    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.type('!');
    await expect(box).toHaveValue('one!\ntwo');

    // Escape here only cancels an input method's suggestion.
    await box.evaluate((el) =>
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }),
      ),
    );
    await expect(box).toBeFocused();
  });

  test('sliders, tabs and shortcuts keep their keys', async ({ page }) => {
    await open(page, '/');
    const volume = page.getByRole('slider', { name: 'Volume' });
    const before = Number(await volume.inputValue());
    await volume.focus();
    await page.keyboard.press('ArrowLeft');
    expect(Number(await volume.inputValue())).toBeLessThan(before);
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true');
    await volume.blur();

    const panel = page.getByRole('tabpanel');
    for (const chord of ['Shift+ArrowRight', 'Control+ArrowRight', 'Meta+ArrowRight'])
      await page.keyboard.press(chord);
    await expect(panel).toContainText('1 of 5');

    await open(page, '/about');
    await page.getByRole('tab', { name: 'About' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: /System/ })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'About' })).toBeFocused();
  });

  test('Enter and Space activate a focused button once', async ({ page }) => {
    await open(page, '/');
    const position = page.getByRole('tabpanel');
    await expect(position).toContainText('1 of 5');
    await page.getByRole('button', { name: 'Navigate right' }).focus();
    await page.keyboard.press('Enter');
    await expect(position).toContainText('2 of 5');
    await page.keyboard.press('Space');
    await expect(position).toContainText('3 of 5');
  });

  test('the wheel and the mouse never move focus onto a card', async ({ page }) => {
    await open(page, '/');
    await page.mouse.wheel(0, 100);
    await expect(page.getByRole('tab', { name: 'Games' })).toHaveAttribute('aria-selected', 'true');
    expect(await focusedText(page)).toBeNull();
    await page.getByRole('button', { name: 'Navigate right' }).click();
    expect(await focusedText(page)).toBe('Navigate right');
  });

  test('a held arrow repeats at the pace of a held D-pad', async ({ page }) => {
    await open(page, '/');
    // Playwright marks every further down() without an up() as a repeat.
    for (let i = 0; i < 5; i++) await page.keyboard.down('ArrowRight');
    await page.keyboard.up('ArrowRight');
    await expect(page.getByRole('tabpanel')).not.toContainText('5 of 5');
  });

  test('Escape closes a page on a narrow window too', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 700 });
    await open(page, '/about');
    await page.keyboard.press('Escape');
    await expect.poll(() => path(page)).toBe('/');
  });
});
