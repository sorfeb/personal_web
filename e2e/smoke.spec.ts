import { expect, test } from '@playwright/test';

import { ROUTES } from './routes';

// Pages wait for images from other people's servers, which would let a slow
// badge service fail these tests.
test.beforeEach(async ({ page, baseURL }) => {
  await page.route(
    (url) => url.origin !== new URL(baseURL!).origin,
    (route) => route.abort(),
  );
});

// js-dos asks for keyboard lock from inside its iframe, which browsers refuse.
// The emulator runs fine without it.
const KEYBOARD_LOCK = /'lock' on 'Keyboard'/;

// A static shell answers 200 even when its client code crashes, so this checks
// for thrown errors and visible content too, not just the status.
for (const route of ROUTES) {
  test(`${route} renders without throwing`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => {
      if (!KEYBOARD_LOCK.test(error.message)) errors.push(error.message);
    });

    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1, h2, button, a').first()).toBeAttached();
    await page.waitForLoadState('load');
    await page.waitForTimeout(500);

    expect(errors).toEqual([]);
  });
}
