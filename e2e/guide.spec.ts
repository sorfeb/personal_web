import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { backgrounds } from '../src/data/backgrounds';
import { TRACKED_ROUTES } from '../src/constants/achievements';
import { connectPad, press } from './pad';

const GUEST = {
  id: null,
  name: 'Guest',
  avatar: 'guest_gamerpic.webp',
  gamerscore: 0,
  isGuest: true,
};
const ACCOUNT = { ...GUEST, id: 'u1', name: 'Player One', gamerscore: 1234, isGuest: false };
const AVATARS = ['20001', '20002', '20003', '20004'].map((name) => ({
  id: `${name}.png`,
  name,
  path: `/assets/avatars/${name}.png`,
}));

/** Answers tRPC batches here, since the suite runs without a database. */
const mockApi = async (
  page: Page,
  profile: typeof GUEST | typeof ACCOUNT = GUEST,
  more: Record<string, unknown> = {},
) => {
  const answers: Record<string, unknown> = {
    'user.getProfile': profile,
    'user.getAvailableAvatars': AVATARS,
    ...more,
  };
  const api = { down: false, answers };
  await page.route('**/api/trpc/**', (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    const failure = {
      error: {
        message: 'down',
        code: -32603,
        data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500 },
      },
    };
    return route.fulfill({
      status: api.down ? 500 : 200,
      json: procedures.map((name) =>
        api.down ? failure : { result: { data: answers[name] ?? null } },
      ),
    });
  });
  return api;
};

/** Two achievements worth 5 and 10, earned in this browser. */
const seedAchievements = (page: Page) =>
  page.addInitScript(() => {
    localStorage.setItem(
      'sorosfebria-achievements-v1',
      JSON.stringify({
        version: 1,
        unlocked: {
          'first-boot': '2026-12-01T00:00:00.000Z',
          'new-you': '2026-12-01T00:00:00.000Z',
        },
        progress: {},
        syncedIds: ['first-boot', 'new-you'],
      }),
    );
  });

const opener = (page: Page) => page.getByRole('button', { name: /^Open profile/ });
const guide = (page: Page) => page.getByRole('dialog');
const blade = (page: Page, name: string) =>
  guide(page).getByRole('navigation').getByRole('button', { name, exact: true });

/** The card gets its name from the API, so by then the page is interactive. */
const gotoDashboard = async (page: Page) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /^Open profile for / })).toBeVisible({
    timeout: 15_000,
  });
};

const openGuide = async (page: Page) => {
  await gotoDashboard(page);
  await opener(page).click();
  await expect(guide(page)).toBeVisible({ timeout: 15_000 });
  // It takes the focus in the same step as it starts to listen.
  await expect(guide(page).locator(':focus')).toHaveCount(1);
};

const expectInViewport = async (page: Page, target: Locator) => {
  const { x, y, width, height } = (await target.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(x).toBeGreaterThanOrEqual(0);
  expect(y).toBeGreaterThanOrEqual(0);
  expect(x + width).toBeLessThanOrEqual(viewport.width);
  expect(y + height).toBeLessThanOrEqual(viewport.height);
};

for (const [name, viewport] of Object.entries({
  'this device': null,
  'a phone': { width: 390, height: 844 },
  'a small phone': { width: 360, height: 640 },
  'a landscape phone': { width: 844, height: 390 },
  'a portrait tablet': { width: 820, height: 1180 },
})) {
  test(`every Guide page can be reached and used on ${name}`, async ({ page }) => {
    // Four page changes, each waiting out its animation.
    test.slow();
    if (viewport) await page.setViewportSize(viewport);
    const { width, height } = page.viewportSize()!;
    await mockApi(page);
    await openGuide(page);

    // Each page, and the controls on it that have to be usable.
    for (const [label, title, controls] of [
      ['Settings', 'System Settings', ['Toggle CRT filter', 'Motion']],
      ['Achievements', 'Achievements', []],
      ['Theme', 'Customize Theme', ['Toggle Circle Ripples', 'Toggle Water Ripples']],
      ['Guest', 'Change Gamer Picture', ['Gamer picture 20001']],
    ] as const) {
      await blade(page, label).click();
      await expect(guide(page).getByRole('heading', { name: title, exact: true })).toBeVisible();

      for (const control of controls) {
        const target = guide(page).getByLabel(control);
        // A trial click fails if anything covers the control.
        await target.click({ trial: true });
        await expectInViewport(page, target);
      }
      const back = guide(page).getByRole('button', { name: 'Back' });
      await back.click({ trial: true });
      await expectInViewport(page, back);

      for (const tab of await guide(page).getByRole('navigation').getByRole('button').all()) {
        await expectInViewport(page, tab);
        if (width <= 768 || height <= 500)
          expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    }
  });
}

test('a long name gives way to the other tabs', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await mockApi(page, { ...ACCOUNT, name: 'Bartholomew Featherstonehaugh' });
  await openGuide(page);

  for (const name of ['Settings', 'Achievements', 'Theme']) {
    const cut = await blade(page, name).evaluate(
      ({ firstElementChild: label }) => label!.scrollWidth > label!.clientWidth,
    );
    expect(cut, name).toBe(false);
    await expectInViewport(page, blade(page, name));
  }
  // Signed-in visitors have three footer buttons, and a phone has no Escape key.
  await expectInViewport(page, guide(page).getByRole('button', { name: 'Log out' }));
  await guide(page).getByRole('button', { name: 'Back' }).click();
  await expect(guide(page)).toBeHidden();
});

test('the theme page offers only wallpapers that exist', async ({ page }) => {
  await mockApi(page);
  await openGuide(page);
  await blade(page, 'Theme').click();

  const wallpapers = guide(page).getByRole('button', { name: /\(selected\)$|^Xbox/ });
  await expect(wallpapers.first()).toBeVisible();
  for (const { name } of backgrounds)
    await expect(guide(page).getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
  // Every pressable thumbnail is a wallpaper from the registry or one of the two ripples.
  await expect(guide(page).locator('button[aria-pressed]')).toHaveCount(backgrounds.length + 2);
});

test('applying a ripple saves it and earns the achievement', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /Background/.test(message.text()))
      errors.push(message.text());
  });
  await mockApi(page);
  await openGuide(page);
  await blade(page, 'Theme').click();

  const ripples = guide(page).getByRole('switch', { name: 'Toggle Circle Ripples' });
  await expect(ripples).toHaveAttribute('aria-checked', 'false');
  await ripples.click();
  await guide(page).getByRole('button', { name: 'Apply' }).click();

  const toast = page.getByRole('status').filter({ hasText: 'Theme settings applied' });
  await expect(toast).toBeVisible();
  // Toasts are painted over the Guide.
  const [toastLayer, guideLayer] = await Promise.all([
    toast.evaluate((el) => Number(getComputedStyle(el.parentElement!).zIndex)),
    guide(page).evaluate((el) => Number(getComputedStyle(el).zIndex)),
  ]);
  expect(toastLayer).toBeGreaterThan(guideLayer);

  const unlocked = await page.evaluate(
    () => JSON.parse(localStorage.getItem('sorosfebria-achievements-v1')!).unlocked,
  );
  expect(unlocked).toHaveProperty('fresh-coat');

  await openGuide(page);
  await blade(page, 'Theme').click();
  await expect(ripples).toHaveAttribute('aria-checked', 'true');
  expect(errors).toEqual([]);
});

test('every settings row changes something', async ({ page }) => {
  await mockApi(page);
  await openGuide(page);
  await blade(page, 'Settings').click();

  const rows = guide(page).getByRole('listitem');
  await expect(rows.first()).toBeVisible();
  for (const row of await rows.all())
    await expect(
      row.getByRole('switch').or(row.getByRole('group')).or(row.getByRole('slider')),
    ).toHaveCount(1);
  for (const dead of ['Audio', 'Controls', 'Privacy', 'About', 'Select'])
    await expect(guide(page).getByText(dead, { exact: true })).toHaveCount(0);

  const crt = guide(page).getByRole('switch', { name: 'Toggle CRT filter' });
  const before = await crt.getAttribute('aria-checked');
  await crt.click();
  await expect(crt).not.toHaveAttribute('aria-checked', before!);
});

for (const [name, profile, score] of [
  ['a guest', GUEST, '15'],
  ['an account', ACCOUNT, '1,234'],
] as const) {
  test(`${name} sees real scores`, async ({ page }) => {
    await seedAchievements(page);
    await mockApi(page, profile);
    await openGuide(page);

    const stat = (label: string) =>
      guide(page).getByText(label, { exact: true }).locator('xpath=following-sibling::*[1]');
    await expect(stat('Gamerscore')).toHaveText(score);
    await expect(stat('Achievements')).toHaveText(/^2 of \d+$/);
    await expect(guide(page).getByText('Games', { exact: true })).toHaveCount(0);
    // The same number as the card behind it.
    await expect(opener(page)).toContainText(score);
  });
}

test('an account sees the game it played last', async ({ page }) => {
  const playedAt = '2026-12-24T12:00:00.000Z';
  await mockApi(page, ACCOUNT, { 'games.lastPlayed': { gameSlug: 'doom', playedAt } });
  await openGuide(page);
  await expect(guide(page).getByText('DOOM')).toHaveText('DOOMDec 24');
});

test('an account that has not played sees no last game', async ({ page }) => {
  await mockApi(page, ACCOUNT);
  const answered = page.waitForResponse(/games\.lastPlayed/);
  await openGuide(page);
  await answered;
  await expect(guide(page).getByText('Gamerscore', { exact: true })).toBeVisible();
  await expect(guide(page).getByText('Last played')).toHaveCount(0);
});

test('focus moves into the Guide, stays there and comes back', async ({ page }) => {
  // Fifty key presses, each checked.
  test.slow();
  await mockApi(page);
  await gotoDashboard(page);

  const inGuide = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  /** Focus resting on nothing is the browser's own turn, as with a native modal dialog. */
  const onPage = () =>
    page.evaluate(
      () =>
        document.activeElement !== document.body &&
        !document.activeElement?.closest('[role="dialog"]'),
    );

  await opener(page).focus();
  await page.keyboard.press('Enter');
  await expect(guide(page)).toBeVisible({ timeout: 15_000 });
  await expect.poll(inGuide).toBe(true);

  for (const key of ['Tab', 'Shift+Tab']) {
    let visits = 0;
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press(key);
      expect(await onPage()).toBe(false);
      if (await inGuide()) visits++;
    }
    expect(visits).toBeGreaterThan(20);
  }

  // Choosing a blade hides it on a wide screen. Focus follows the page it opened.
  await blade(page, 'Settings').focus();
  await page.keyboard.press('Space');
  await expect(guide(page).getByRole('switch', { name: 'Toggle CRT filter' })).toBeVisible();
  expect(await inGuide()).toBe(true);

  await page.keyboard.press('Escape');
  await expect(guide(page)).toBeHidden();
  await expect(opener(page)).toBeFocused();

  // The page behind works again.
  await page.keyboard.press('Tab');
  expect(await onPage()).toBe(true);
});

const prompts = (page: Page) => guide(page).getByRole('group', { name: 'Button prompts' });

test('a controller moves around the Guide, picks a blade and backs out', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Controllers work in the desktop layout only');
  await connectPad(page);
  await mockApi(page);
  await openGuide(page);
  await expect(guide(page).getByRole('button', { name: 'Gamer picture 20001' })).toBeVisible();

  const theme = blade(page, 'Theme');
  for (let i = 0; i < 6; i++) await press(page, 'RIGHT');
  await expect(theme).toBeFocused();
  await press(page, 'A');
  await expect(guide(page).getByRole('switch', { name: 'Toggle Water Ripples' })).toBeVisible();

  await press(page, 'B');
  await expect(guide(page)).toBeHidden();
  await expect(opener(page)).toBeFocused();
});

test('the shoulder buttons change page, and stop at the last one', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Controllers work in the desktop layout only');
  await connectPad(page);
  await mockApi(page);
  await openGuide(page);

  const title = (name: string) => guide(page).getByRole('heading', { name, exact: true });
  for (const [button, name] of [
    ['RB', 'Customize Theme'],
    ['RB', 'Customize Theme'],
    ['LB', 'Change Gamer Picture'],
    ['LB', 'Achievements'],
    ['LB', 'System Settings'],
    ['LB', 'System Settings'],
  ] as const) {
    await press(page, button);
    await expect(title(name)).toBeVisible();
  }
});

test.describe('a button prompt does what it says', () => {
  /** Signed in, with the two requests the prompts make recorded. */
  const openAccount = async (page: Page) => {
    await connectPad(page);
    const api = await mockApi(page, ACCOUNT);
    const sent: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST') sent.push(new URL(request.url()).pathname);
    });
    await page.route('**/api/auth/**', (route) => {
      if (route.request().url().includes('sign-out')) {
        api.answers['user.getProfile'] = GUEST;
        return route.fulfill({ json: { success: true } });
      }
      return route.fulfill({
        json: {
          user: { id: 'u1', name: 'Player One', email: 'p@example.com' },
          session: { id: 's1', userId: 'u1', expiresAt: '2999-01-01T00:00:00.000Z' },
        },
      });
    });
    await openGuide(page);
    await expect(prompts(page).getByRole('button', { name: 'Log out' })).toBeVisible();
    return sent;
  };

  /** The prompt with that letter on it, by hand or from the controller. */
  const use = async (page: Page, by: string, letter: 'X' | 'Y') => {
    if (by === 'controller') return press(page, letter);
    return prompts(page).getByRole('button').filter({ hasText: letter }).click();
  };

  for (const by of ['controller', 'pointer']) {
    test(`with a ${by}`, async ({ page, isMobile }) => {
      test.skip(isMobile && by === 'controller', 'Controllers work in the desktop layout only');

      const sent = await openAccount(page);
      const save = prompts(page).getByRole('button', { name: 'Save' });
      await expect(save).toBeDisabled();
      await guide(page).getByRole('button', { name: 'Gamer picture 20002' }).click();
      await expect(save).toBeEnabled();
      await use(page, by, 'Y');
      await expect.poll(() => sent.join()).toContain('user.updateProfile');
      await expect(guide(page)).toBeHidden();

      await opener(page).click();
      await blade(page, 'Theme').click();
      await guide(page).getByRole('switch', { name: 'Toggle Circle Ripples' }).click();
      await expect(prompts(page).getByRole('button', { name: 'Apply' })).toBeVisible();
      await use(page, by, 'Y');
      await expect(
        page.getByRole('status').filter({ hasText: 'Theme settings applied' }),
      ).toBeVisible();

      await blade(page, 'Player One').click();
      await expect(prompts(page).getByRole('button', { name: 'Log out' })).toBeVisible();
      await use(page, by, 'X');
      await expect.poll(() => sent.join()).toContain('sign-out');
      await expect(guide(page)).toBeHidden();
      await expect(opener(page)).toHaveAccessibleName('Open profile for Guest');
    });
  }

  test('also while its page is still sliding in', async ({ page }) => {
    await openAccount(page);
    // Inside the page: a round trip could take longer than the slide.
    await page.evaluate(async () => {
      const press = (name: string) =>
        [...document.querySelectorAll<HTMLElement>('[role="dialog"] button')]
          .find((button) => button.textContent!.endsWith(name))!
          .click();
      press('Theme');
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      press('Apply');
    });
    await expect(page.getByRole('status').filter({ hasText: 'No changes to apply' })).toBeVisible();
  });

  test('and A, which presses what has the focus, is never one of them', async ({ page }) => {
    await openAccount(page);
    for (const name of ['Settings', 'Achievements', 'Theme', 'Player One']) {
      await blade(page, name).click();
      await expect(prompts(page).getByRole('button', { name: 'Back' })).toBeVisible();
      const letters = await prompts(page).locator('[aria-hidden]').allInnerTexts();
      expect(letters).not.toContain('A');
      expect(letters).toContain('B');
    }
  });
});

test('a tooltip sits over its button and describes it', async ({ page }) => {
  await mockApi(page);
  await openGuide(page);
  const back = prompts(page).getByRole('button', { name: 'Back' });
  await expect(back).toHaveAccessibleDescription('Close menu');

  const tooltip = guide(page).getByRole('tooltip', { name: 'Close menu' });
  await expect(tooltip).toHaveCount(0);
  await back.focus();
  await expect(tooltip).toBeVisible();
  await tooltip.evaluate((el) => Promise.all(el.getAnimations().map(({ finished }) => finished)));

  const [over, under] = [(await tooltip.boundingBox())!, (await back.boundingBox())!];
  expect(over.x + over.width / 2).toBeCloseTo(under.x + under.width / 2, 0);
  expect(over.y + over.height).toBeLessThanOrEqual(under.y);
  await expectInViewport(page, tooltip);
});

/** Opens the Guide, changes page and closes it, watching every frame. */
const watchMotion = async (page: Page) => {
  await mockApi(page);
  await gotoDashboard(page);
  await page.evaluate(() => {
    const seen = { moved: [] as string[], faded: false };
    const moved = new Set<string>();
    (window as unknown as { __seen: typeof seen }).__seen = seen;
    const look = () => {
      for (const el of document.querySelectorAll<HTMLElement>(
        '[role="dialog"], [role="dialog"] *',
      )) {
        // framer-motion writes to the style attribute; the blades use CSS animations.
        const styled = el.style.transform !== '' || el.style.opacity !== '' || el.closest('nav');
        if (!styled) continue;
        const { transform, opacity } = getComputedStyle(el);
        if (Number(opacity) < 1) seen.faded = true;
        if (transform !== 'none' && transform !== 'matrix(1, 0, 0, 1, 0, 0)')
          moved.add(String(el.className));
      }
      seen.moved = [...moved];
      requestAnimationFrame(look);
    };
    look();
  });
  await opener(page).click();
  await expect(guide(page)).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(600);
  await blade(page, 'Settings').click();
  await expect(guide(page).getByRole('switch')).toBeVisible();
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await expect(guide(page)).toBeHidden();
  return page.evaluate(
    () => (window as unknown as { __seen: { moved: string[]; faded: boolean } }).__seen,
  );
};

test('the Guide slides and fades', async ({ page }) => {
  const { moved, faded } = await watchMotion(page);
  expect(moved).not.toEqual([]);
  expect(faded).toBe(true);
});

test('with reduced motion the Guide only fades', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { moved, faded } = await watchMotion(page);
  expect(moved).toEqual([]);
  expect(faded).toBe(true);
});

test('a failed profile says so, and can be tried again', async ({ page }) => {
  const api = await mockApi(page);
  api.down = true;
  const asked = page.waitForResponse('**/api/trpc/**');
  await page.goto('/');
  await asked;
  await page.getByRole('button', { name: 'Open profile' }).click();

  await expect(guide(page)).toBeVisible({ timeout: 15_000 });
  await expect(guide(page).getByText('Loading profile…')).toBeVisible();
  // The API client retries for about seven seconds before it gives up.
  await expect(guide(page).getByText('Your profile could not be loaded.')).toBeVisible({
    timeout: 20_000,
  });

  // The rest of the Guide does not need the API.
  await blade(page, 'Settings').click();
  await expect(guide(page).getByRole('switch', { name: 'Toggle CRT filter' })).toBeVisible();
  await blade(page, 'Profile').click();

  api.down = false;
  await guide(page).getByRole('button', { name: 'Try again' }).click();
  await expect(guide(page).getByRole('button', { name: 'Gamer picture 20001' })).toBeVisible();
});

test('a focused button survives the profile arriving', async ({ page }) => {
  await mockApi(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/trpc/**getAvailableAvatars**', async (route) => {
    await held;
    await route.fallback();
  });
  await openGuide(page);

  const back = guide(page).getByRole('button', { name: 'Back' });
  await back.focus();
  release();
  await expect(guide(page).getByRole('button', { name: 'Sign in' })).toBeVisible();
  // Longer than the old buttons took to fade out.
  await page.waitForTimeout(500);
  await expect(back).toBeFocused();
});

test('seeing every page is counted without the empty one', async ({ page }) => {
  const visit = async (saved: string[]) => {
    await page.addInitScript(
      ([key, routesVisited]) => {
        if (sessionStorage.getItem('seeded') === String(routesVisited)) return;
        sessionStorage.setItem('seeded', String(routesVisited));
        const progress = { routesVisited };
        localStorage.setItem(
          key as string,
          JSON.stringify({ version: 1, unlocked: {}, progress, syncedIds: [] }),
        );
      },
      ['sorosfebria-achievements-v1', saved] as const,
    );
    await page.goto('/about');
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem('sorosfebria-achievements-v1')!).progress.routesVisited,
        ),
      )
      .toContain('/about');
    return page.evaluate(
      () =>
        'completionist' in
        JSON.parse(localStorage.getItem('sorosfebria-achievements-v1')!).unlocked,
    );
  };
  const others = TRACKED_ROUTES.filter((route) => route !== '/about');

  // Books was visited while it still counted. It must not stand in for a page not seen.
  expect(await visit(['/books', ...others.slice(1)])).toBe(false);
  expect(await visit([...others])).toBe(true);
});

test('the recruiter shortcut is coming straight to the card, not through the dashboard', async ({
  page,
}) => {
  await mockApi(page);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('sorosfebria-achievements-v1') ?? '{}'));

  await page.goto('/');
  await page.getByRole('link', { name: 'Gamercard' }).click();
  await expect(page).toHaveURL('/card');
  // Saved when the card opens, which is when the shortcut would be too.
  await expect.poll(async () => (await saved()).progress?.gamercardSections).toContain('profile');
  expect((await saved()).unlocked).not.toHaveProperty('headhunter');

  await page.goto('/card');
  await expect.poll(async () => (await saved()).unlocked).toHaveProperty('headhunter');
});

for (const [old, section] of [
  ['/leetcode', '#gc-skills'],
  ['/certifications', '#gc-skills'],
  ['/profile', '#gc-about'],
])
  test(`${old} leads to the card that holds it now`, async ({ page }) => {
    await mockApi(page);
    await page.goto(old);
    await expect(page).toHaveURL('/card');
    await expect(page.locator(section)).toBeAttached();
  });
