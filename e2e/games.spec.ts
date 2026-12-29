import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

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

  for (const [name, viewport] of Object.entries({
    portrait: { width: 390, height: 844 },
    'small portrait': { width: 360, height: 640 },
    landscape: { width: 844, height: 390 },
    'small landscape': { width: 667, height: 375 },
    tablet: { width: 820, height: 1180 },
  })) {
    test(`fit beside the picture in ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await startGame(page);

      const boxes = await page.evaluate(() =>
        [
          document.querySelector('iframe')!,
          document.querySelector('[aria-label=Directions]')!,
          ...document.querySelectorAll('button'),
        ]
          .map((element) => element.getBoundingClientRect())
          .filter(({ width }) => width > 0)
          .map(({ left, top, right, bottom }) => ({ left, top, right, bottom })),
      );
      // The picture, the directions, five buttons and Power off.
      expect(boxes).toHaveLength(8);
      for (const [index, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThanOrEqual(0);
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
