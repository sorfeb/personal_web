import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { homePosition } from './menu-data';

const GUEST = {
  id: null,
  name: 'Guest',
  avatar: 'guest_gamerpic.webp',
  gamerscore: 0,
  isGuest: true,
};

const ANSWERS: Record<string, unknown> = {
  'user.getProfile': GUEST,
  'audio.getYouTubePlaylist': [],
  'audio.getCatalog': [
    {
      source: 'audio',
      id: 't1',
      name: 'Test',
      artist: 'Test',
      url: '/assets/audio/ps2_ding.wav',
      duration: 1,
    },
  ],
};

/** Home, with nothing waiting for a database. */
const openHome = async (page: Page, viewport?: { width: number; height: number }) => {
  if (viewport) await page.setViewportSize(viewport);
  await page.route('**/api/trpc/**', (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    return route.fulfill({
      json: procedures.map((name) => ({
        result: { data: ANSWERS[name] ?? null },
      })),
    });
  });
  await page.goto('/');
  // It gets its name from the API, so by then the page is interactive.
  await expect(page.getByRole('button', { name: 'Open profile for Guest' })).toBeVisible({
    timeout: 15_000,
  });
};

const blade = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });

const expectOpen = (page: Page, name: string) =>
  expect(blade(page, name)).toHaveAttribute('aria-selected', 'true');

/** Every blade from front to back, once the list has stopped. */
const blades = async (page: Page, axis: 'x' | 'y') => {
  await page
    .getByRole('tablist')
    .evaluate((list) =>
      Promise.all(list.getAnimations({ subtree: true }).map(({ finished }) => finished)),
    );
  const boxes = await page.getByRole('tab').evaluateAll((tabs) =>
    tabs.map((tab) => {
      const { left, bottom, height } = tab.getBoundingClientRect();
      return {
        name: tab.textContent!,
        left,
        bottom,
        height,
        opacity: Number(getComputedStyle(tab).opacity),
      };
    }),
  );
  return boxes.sort((a, b) => (axis === 'x' ? a.left - b.left : b.bottom - a.bottom));
};

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };

test.describe('the blade menu', () => {
  test('recedes behind the open blade, and never lets go of the front', async ({ page }) => {
    await openHome(page, LAPTOP);
    const before = await blades(page, 'y');
    expect(before.map(({ name }) => name)).toEqual(['Home', 'Credits', 'Misc', 'Gallery', 'Games']);

    // Smaller, closer together and fainter, all the way back.
    const gaps = before.slice(1).map(({ bottom }, i) => before[i].bottom - bottom);
    for (let i = 1; i < before.length; i++) {
      expect(before[i].height).toBeLessThan(before[i - 1].height);
      expect(before[i].opacity).toBeLessThan(before[i - 1].opacity);
      if (i > 1) expect(gaps[i - 1]).toBeLessThan(gaps[i - 2]);
    }

    await page.keyboard.press('ArrowDown');
    await expectOpen(page, 'Games');
    const after = await blades(page, 'y');
    expect(after.map(({ name }) => name)).toEqual(['Games', 'Home', 'Credits', 'Misc', 'Gallery']);
    expect(after[0].bottom).toBeCloseTo(before[0].bottom, 0);
  });

  test('has no ends', async ({ page }) => {
    await openHome(page, LAPTOP);
    await page.keyboard.press('ArrowUp');
    await expectOpen(page, 'Credits');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expectOpen(page, 'Games');
  });

  test('moves once for one push of the wheel', async ({ page }) => {
    await openHome(page, LAPTOP);
    // One push of a trackpad, all at once: page.mouse.wheel waits between events.
    await page.evaluate(() => {
      for (let i = 0; i < 8; i++) window.dispatchEvent(new WheelEvent('wheel', { deltaY: 12 }));
    });
    await expectOpen(page, 'Games');
    await page.waitForTimeout(400);
    await page.mouse.wheel(0, 40);
    await expectOpen(page, 'Gallery');
  });

  test('the prompts do what their buttons do', async ({ page }) => {
    await openHome(page, LAPTOP);
    const prompts = page.getByRole('group', { name: 'Button prompts' });
    await prompts.getByRole('button', { name: 'Music' }).click();
    await expect(page.locator('#wmp-player-portal')).toBeAttached({ timeout: 15_000 });

    await openHome(page, LAPTOP);
    await blade(page, 'Games').click();
    await prompts.getByRole('button', { name: 'Select' }).click();
    await expect(page).toHaveURL(/\/games\/doom$/);
  });
});

test.describe('the blade menu on a phone', () => {
  test.use({ hasTouch: true });

  for (const viewport of [PHONE, { width: 360, height: 640 }, { width: 320, height: 568 }]) {
    test(`is one row that fits and can be tapped at ${viewport.width}px`, async ({ page }) => {
      await openHome(page, viewport);
      const row = await blades(page, 'x');
      expect(row.map(({ name }) => name)).toEqual(['Home', 'Games', 'Gallery', 'Misc', 'Credits']);

      // What a finger gets, in both directions from the middle of each name's place.
      const targets = await page.getByRole('tab').evaluateAll((tabs) =>
        tabs.map((tab) => {
          const box = tab.getBoundingClientRect();
          const x = box.left + 2;
          const y = box.top + box.height / 2;
          const isHit = (dx: number, dy: number) =>
            document.elementFromPoint(x + dx, y + dy) === tab;
          return isHit(0, -20) && isHit(0, 20) && isHit(24, 0);
        }),
      );
      expect(targets).toEqual([true, true, true, true, true]);

      for (const name of ['Credits', 'Misc', 'Gallery', 'Games', 'Home']) {
        await blade(page, name).tap();
        await expectOpen(page, name);
        const [front] = await blades(page, 'x');
        expect(front.name).toBe(name);
        const { right } = await page.getByRole('tab').evaluateAll((tabs) => ({
          right: Math.max(...tabs.map((tab) => tab.getBoundingClientRect().right)),
        }));
        expect(right).toBeLessThanOrEqual(viewport.width);
      }
    });
  }

  /** Playwright has no swipe of its own. */
  const swipe = (page: Page, from: [number, number], to: [number, number]) =>
    page.evaluate(
      ([[x1, y1], [x2, y2]]) => {
        const target = document.elementFromPoint(x1, y1)!;
        const send = (type: string, clientX: number, clientY: number) => {
          const touch = new Touch({ identifier: 1, target, clientX, clientY });
          target.dispatchEvent(
            new TouchEvent(type, {
              bubbles: true,
              touches: type === 'touchend' ? [] : [touch],
              changedTouches: [touch],
            }),
          );
        };
        send('touchstart', x1, y1);
        send('touchend', x2, y2);
      },
      [from, to] as const,
    );

  test('a swipe over the cards changes blade, a scroll does not', async ({ page }) => {
    await openHome(page, PHONE);
    await swipe(page, [300, 400], [120, 410]);
    await expectOpen(page, 'Games');
    await swipe(page, [120, 400], [300, 410]);
    await expectOpen(page, 'Home');
    await swipe(page, [200, 600], [210, 300]);
    await expectOpen(page, 'Home');
    await swipe(page, [200, 400], [180, 400]);
    await expectOpen(page, 'Home');
  });

  test('swiping past the last blade comes round to the first', async ({ page }) => {
    await openHome(page, PHONE);
    for (const name of ['Games', 'Gallery', 'Misc', 'Credits', 'Home']) {
      await swipe(page, [300, 400], [120, 410]);
      await expectOpen(page, name);
    }
    await swipe(page, [120, 400], [300, 410]);
    await expectOpen(page, 'Credits');

    // The one that went round is last in the row, not missing from it.
    const row = await blades(page, 'x');
    expect(row.map(({ name }) => name)).toEqual(['Credits', 'Home', 'Games', 'Gallery', 'Misc']);
  });

  for (const viewport of [PHONE, { width: 320, height: 568 }]) {
    test(`the dot beside the open blade is on screen at ${viewport.width}px`, async ({ page }) => {
      await openHome(page, viewport);
      const dot = await blade(page, 'Home').evaluate((tab) => {
        const { display, right, width } = getComputedStyle(tab, '::before');
        const edge = tab.getBoundingClientRect().right;
        return { display, left: edge - parseFloat(right) - parseFloat(width) };
      });
      expect(dot.display).toBe('block');
      expect(dot.left).toBeGreaterThanOrEqual(4);
    });
  }

  test('beside a card stack, sideways moves the cards', async ({ page }) => {
    await openHome(page, { width: 844, height: 390 });
    await swipe(page, [500, 200], [300, 205]);
    await expect(page.getByRole('tabpanel')).toContainText(homePosition(2));
    await expectOpen(page, 'Home');
    await swipe(page, [400, 250], [405, 120]);
    await expectOpen(page, 'Games');
  });
});
