import { expect, test } from '@playwright/test';

import { ROUTES } from './routes';

/*
 * The complete content policy only reports, so a page that breaks it still works.
 * These fail instead, and name what the page asked for.
 */

declare global {
  interface Window {
    violations: string[];
  }
}

for (const route of ROUTES) {
  test(`${route} loads only what the content policy lists`, async ({ page, isMobile }) => {
    await page.addInitScript(() => {
      window.violations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        window.violations.push(`${event.effectiveDirective}: ${event.blockedURI}`);
      });
    });

    await page.goto(route);
    await page.waitForLoadState('load');
    await page.waitForTimeout(500);
    // The emulator asks for the most while it boots. Phones do not start it.
    if (route.startsWith('/games/') && !isMobile) {
      await expect(page.getByText('Tuning channel…')).toBeHidden({ timeout: 20_000 });
    }

    const violations = await Promise.all(
      page.frames().map((frame) => frame.evaluate(() => window.violations ?? [])),
    );
    expect(violations.flat()).toEqual([]);
  });
}

test('every response carries the security headers', async ({ request }) => {
  for (const path of ['/', '/embed/dos.html', '/api/auth/get-session']) {
    const headers = (await request.get(path)).headers();

    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'self'");
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['x-frame-options'], path).toBe('SAMEORIGIN');
    expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy'], path).toContain('camera=()');
    expect(headers['x-powered-by'], path).toBeUndefined();
  }
});
