import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { HOME, homePosition } from './menu-data';
import { ROUTES } from './routes';
import { byClass } from './byClass';

// Pages wait for images from other people's servers, which would let a slow
// badge service fail these tests.
test.beforeEach(async ({ page, baseURL }) => {
  await page.route(
    (url) => url.origin !== new URL(baseURL!).origin,
    (route) => route.abort(),
  );
});

/** Content rolls off the screen on purpose. */
const MOVING = new Set(['/credits-assets', '/credits-tech']);

/**
 * Text and controls that no amount of scrolling can bring fully into view.
 *
 * The document is `overflow: hidden`, so content that does not fit is cut off
 * silently instead of adding a scrollbar. Checking the page width, the usual
 * test, passes while half an article is missing.
 */
const findUnreachable = (page: Page) =>
  page.evaluate(() => {
    const SLACK = 2;
    const problems: string[] = [];

    for (const el of document.querySelectorAll('a, button, h1, h2, h3, p, input, table, pre')) {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height || style.visibility === 'hidden') continue;
      if (el.closest('[aria-hidden="true"], [data-passed]')) continue;

      let canScrollX = false;
      let canScrollY = false;
      for (let node = el.parentElement; node; node = node.parentElement) {
        const parent = getComputedStyle(node);
        const area = node.getBoundingClientRect();
        // Clipped sideways by an ancestor that does not scroll sideways.
        if (parent.overflowX === 'auto' || parent.overflowX === 'scroll') canScrollX = true;
        else if (parent.overflowX !== 'visible' && !canScrollX && node !== document.body) {
          if (box.right > area.right + SLACK || box.left < area.left - SLACK) {
            problems.push(`clipped sideways: ${describe(el)}`);
            break;
          }
        }
        // Cut off above or below, with nothing in between that could scroll it back.
        if (parent.overflowY === 'auto' || parent.overflowY === 'scroll') canScrollY = true;
        else if (
          parent.overflowY !== 'visible' &&
          !canScrollY &&
          node !== document.body &&
          node !== document.documentElement
        ) {
          if (box.bottom > area.bottom + SLACK || box.top < area.top - SLACK) {
            problems.push(`clipped vertically: ${describe(el)}`);
            break;
          }
        }
      }

      const { clientWidth, clientHeight } = document.documentElement;
      if (!canScrollX && (box.right > clientWidth + SLACK || box.left < -SLACK))
        problems.push(`off screen sideways: ${describe(el)}`);
      if (!canScrollY && (box.bottom > clientHeight + SLACK || box.top < -SLACK))
        problems.push(`off screen vertically: ${describe(el)}`);
    }

    function describe(el: Element) {
      return `<${el.tagName.toLowerCase()}> ${(el.textContent ?? '').trim().slice(0, 40)}`;
    }
    return [...new Set(problems)];
  });

const settle = async (page: Page) => {
  await page.waitForLoadState('load');
  // Longest entrance: the card deal, 5 x 80ms + 500ms.
  await page.waitForTimeout(1200);
};

/** Answers tRPC batches here, since the suite runs without a database. */
const mockApi = (page: Page, answers: Record<string, unknown>, { slow }: { slow?: string } = {}) =>
  page.route('**/api/trpc/**', async (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    if (slow && procedures.includes(slow)) await page.waitForTimeout(1000);
    await route.fulfill({
      json: procedures.map((name) => ({ result: { data: answers[name] ?? null } })),
    });
  });

test.describe('nothing is cut off', () => {
  for (const route of [...ROUTES, '/no-such-page']) {
    if (MOVING.has(route)) continue;
    test(route, async ({ page }) => {
      await page.goto(route);
      await settle(page);
      expect(await findUnreachable(page)).toEqual([]);
    });
  }

  // Sizes the two projects do not cover, where these pages used to break.
  for (const [name, viewport] of Object.entries({
    'landscape phone': { width: 844, height: 390 },
    'small phone': { width: 360, height: 640 },
    'portrait tablet': { width: 820, height: 1180 },
    'short laptop': { width: 1366, height: 600 },
  })) {
    test(`/ on a ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await settle(page);
      expect(await findUnreachable(page)).toEqual([]);
    });
  }
});

test('/projects scrolls to the last project with the mouse wheel', async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 300 });
  await page.goto('/projects');
  await settle(page);

  const end = page.locator('button[aria-expanded]').last();
  await expect(end).not.toBeInViewport();

  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, 10_000);
  await expect(end).toBeInViewport({ ratio: 1 });
});

// Its loading state always fits; the page only fills up once Spotify answers.
for (const [name, viewport] of Object.entries({
  'this device': null,
  'a landscape phone': { width: 844, height: 390 },
})) {
  test(`/my-playlists with playlists loaded, on ${name}`, async ({ page }) => {
    if (viewport) await page.setViewportSize(viewport);
    await mockApi(page, {
      'spotify.getPlaylists': {
        items: Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, name: `Playlist ${i}` })),
      },
    });
    await page.goto('/my-playlists');
    await expect(page.getByText('Playlist 0', { exact: true })).toBeVisible();
    await settle(page);
    expect(await findUnreachable(page)).toEqual([]);

    // Nothing may be painted over the button prompts.
    const covered = await page.evaluate((selector) => {
      const legend = document.querySelector(selector)!;
      return [...legend.children]
        .filter((item) => {
          const { left, top, width, height } = item.getBoundingClientRect();
          return !legend.contains(document.elementFromPoint(left + width / 2, top + height / 2));
        })
        .map((item) => item.textContent);
    }, byClass('prompts'));
    expect(covered).toEqual([]);
    // The card must stay inside the window that scrolls it.
    const [card, panel] = await page.evaluate(
      (selectors) =>
        selectors.map((selector) => {
          const box = document.querySelector(selector)!.getBoundingClientRect();
          return { left: box.left, right: box.right };
        }),
      ['playerCard', 'window'].map(byClass),
    );
    expect(card.left).toBeGreaterThanOrEqual(panel.left);
    expect(card.right).toBeLessThanOrEqual(panel.right);
  });
}

// The server's markup is the page. If hydration replaces it, visitors watch the
// layout swap, and everything that ran before the swap runs twice.
for (const route of ['/', '/about', '/blog', '/card']) {
  test(`${route} keeps its server-rendered elements`, async ({ page }) => {
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        Object.assign(window, { __served: [...document.querySelectorAll('.crt *')] });
      });
    });
    await page.goto(route);
    await settle(page);

    const { served, lost } = await page.evaluate(() => {
      const elements = (window as unknown as { __served: Element[] }).__served;
      return {
        served: elements.length,
        // Loading placeholders are meant to be replaced; the page around them is not.
        lost: elements
          .filter((el) => !el.isConnected && !/skeleton/i.test(String(el.className)))
          .map((el) => el.outerHTML.slice(0, 100)),
      };
    });
    expect(served).toBeGreaterThan(20);
    expect(lost).toEqual([]);
  });
}

test('crossing the breakpoint rearranges the cards without rebuilding them', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await settle(page);

  const panel = page.getByRole('tabpanel');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText(homePosition(3));
  // Passed cards leave the tab order.
  await expect(panel.getByRole('link', { name: HOME[1].title })).toBeHidden();

  const first = await panel.locator('a').first().elementHandle();
  await page.setViewportSize({ width: 390, height: 844 });
  // The grid shows every card, including the two the stack had moved past.
  for (const { title } of HOME)
    await expect(panel.getByRole('link', { name: title })).toBeVisible();
  expect(await first!.evaluate((el) => el.isConnected)).toBe(true);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(panel).toContainText(homePosition(3));
});

test('a game downloads nothing until it is started', async ({ page }) => {
  const emulator: string[] = [];
  page.on('request', (request) => {
    if (/\/embed\/dos|\/emulators\//.test(request.url())) emulator.push(request.url());
  });
  await page.goto('/games/doom');
  await settle(page);
  expect(emulator).toEqual([]);

  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('iframe')).toBeVisible();
  await expect.poll(() => emulator.length).toBeGreaterThan(0);
});

test('the media player opens on screen', async ({ page }) => {
  // The player fetches YouTube's script. Never answer it: the player has to open
  // without it, and the test must not depend on someone else's site.
  await page.route(/youtube\.com/, () => {});
  await mockApi(page, {
    'audio.getCatalog': [
      { id: 't1', title: 'Test', artist: 'Test', url: '/assets/audio/ps2_ding.wav', duration: 1 },
    ],
    'audio.getYouTubePlaylist': [],
  });
  await page.goto('/music', { waitUntil: 'domcontentloaded' });
  // The skin's canvas is wider than a phone and mostly transparent, so measure
  // the artwork itself, not the window around it.
  const face = page.locator('[class*="playerWindow"] [class*="subview"]').first();
  await expect(face).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(500);

  const { x, width } = (await face.boundingBox())!;
  expect(x).toBeGreaterThanOrEqual(0);
  expect(x + width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('the Guide opens even when its data is slow', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await mockApi(
    page,
    {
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
    },
    { slow: 'user.getAvailableAvatars' },
  );

  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Open profile for Guest' }).click();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 });
  await settle(page);
  expect(errors).toEqual([]);

  // Avatars and side blades were once clickable divs, out of reach of the keyboard.
  const avatar = page.getByRole('button', { name: 'Gamer picture 20001' });
  await avatar.focus();
  await page.keyboard.press('Enter');
  await expect(avatar).toHaveAttribute('aria-pressed', 'true');
  // Phones hide the side blades.
  if (!isMobile) {
    const blade = page.getByRole('button', { name: 'Theme', exact: true });
    await blade.focus();
    await page.keyboard.press('Enter');
    await expect(blade).toBeHidden();
  }

  // Second open reuses the loaded code.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('the page cannot be pushed sideways', async ({ page }) => {
  await page.goto('/games/doom');
  const pushed = await page.evaluate(() => {
    document.body.scrollLeft = 500;
    return document.body.scrollLeft;
  });
  expect(pushed).toBe(0);
});

test('every tab on /design-system shows its whole name', async ({ page }) => {
  await page.goto('/design-system');
  const tabs = page.getByRole('tab');
  await expect(tabs.first()).toBeVisible();
  const cut = await tabs.evaluateAll((all) =>
    all
      .filter((tab) =>
        [...tab.querySelectorAll('span')].some((span) => span.scrollWidth > span.clientWidth + 1),
      )
      .map((tab) => tab.textContent),
  );
  expect(cut).toEqual([]);

  await tabs.last().click();
  // Scrolling can stop a fraction of a pixel short.
  await expect(tabs.last()).toBeInViewport({ ratio: 0.99 });
});
