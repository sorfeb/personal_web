import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { ROUTES } from './routes';
import { byClass } from './byClass';

const STORAGE_KEY = 'sorosfebria-motion';
const CHOICES = ['System', 'Full', 'Reduced'] as const;
type Choice = (typeof CHOICES)[number];

const ANSWERS: Record<string, unknown> = {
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

// No database, and nothing from other people's servers.
test.beforeEach(async ({ page, baseURL }) => {
  await page.route(
    (url) => url.origin !== new URL(baseURL!).origin,
    (route) => route.abort(),
  );
  await page.route('**/api/trpc/**', (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    return route.fulfill({
      json: procedures.map((name) => ({ result: { data: ANSWERS[name] ?? null } })),
    });
  });
});

const root = (page: Page) => page.locator('html');
const guide = (page: Page) => page.getByRole('dialog');
const choice = (page: Page, name: Choice) =>
  guide(page).getByRole('group', { name: 'Motion' }).getByRole('button', { name, exact: true });

const save = (page: Page, value: string) =>
  page.addInitScript(([key, saved]) => localStorage.setItem(key, saved), [STORAGE_KEY, value]);

const openSettings = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Open profile for / }).click({ timeout: 15_000 });
  await guide(page)
    .getByRole('navigation')
    .getByRole('button', { name: 'Settings', exact: true })
    .click({ timeout: 15_000 });
  await expect(choice(page, 'System')).toBeVisible();
};

interface Seen {
  /** Changed place, size or angle from one frame to the next. */
  moved: string[];
  /** Animations that never end. */
  loops: string[];
  faded: string[];
}

/** Watches every frame of every page from its first one. Read it with `seen`. */
const watch = (page: Page) =>
  page.addInitScript(() => {
    const found = { moved: new Set<string>(), loops: new Set<string>(), faded: new Set<string>() };
    const last = new Map<Element, { place: string; light: string }>();
    const NOWHERE = new Set(['matrix(1, 0, 0, 1, 0, 0)', '0px', '0px 0px', '1', '0deg']);
    const describe = (el: Element, pseudo = '') =>
      `${el.closest('#wmp-player-portal') ? 'WMP ' : ''}${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}${pseudo}`;

    const look = () => {
      const animated = new Set<Element>();
      for (const animation of document.getAnimations()) {
        const { target, pseudoElement } = animation.effect as KeyframeEffect;
        if (!target) continue;
        // Counts while paused too: a held hover would start it again.
        if (animation.effect!.getTiming().iterations === Infinity)
          found.loops.add(describe(target, pseudoElement ?? ''));
        // Transitions of a size or an offset, on pseudo-elements too.
        if (
          animation instanceof CSSTransition &&
          !/opacity|visibility|color|shadow|fill|stroke$|filter/.test(animation.transitionProperty)
        )
          found.moved.add(`${animation.transitionProperty} of ${describe(target)}`);
        if (!pseudoElement) animated.add(target);
      }
      // framer-motion writes to the style attribute instead.
      for (const el of document.querySelectorAll('[role="dialog"] [style], [role="dialog"][style]'))
        animated.add(el);

      for (const el of animated) {
        const { transform, translate, scale, rotate, opacity, filter } = getComputedStyle(el);
        // Being moved by nothing can be spelled in more than one way.
        const place = [transform, translate, scale, rotate]
          .map((value) => (NOWHERE.has(value) ? 'none' : value))
          .join(' ');
        const now = { place, light: `${opacity} ${filter}` };
        const before = last.get(el);
        if (before && before.place !== now.place) found.moved.add(describe(el));
        if (before && before.light !== now.light) found.faded.add(describe(el));
        last.set(el, now);
      }
      // Anything that stopped being animated starts over the next time.
      for (const el of last.keys()) if (!animated.has(el)) last.delete(el);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);

    Object.assign(window, {
      __seen: () => ({
        moved: [...found.moved],
        loops: [...found.loops],
        faded: [...found.faded],
      }),
      __forget: () => Object.values(found).forEach((names) => names.clear()),
    });
  });

const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { __seen: () => Seen }).__seen());
const forget = (page: Page) =>
  page.evaluate(() => (window as unknown as { __forget: () => void }).__forget());

for (const [system, resolved] of [
  ['no-preference', 'full'],
  ['reduce', 'reduced'],
] as const) {
  test.describe(`with the system set to ${system}`, () => {
    test.use({ contextOptions: { reducedMotion: system } });

    test('each choice applies at once and survives a reload', async ({ page }) => {
      // Opens the Guide four times.
      test.slow();
      await openSettings(page);
      await expect(choice(page, 'System')).toHaveAttribute('aria-pressed', 'true');
      await expect(root(page)).toHaveAttribute('data-motion', resolved);

      for (const [name, result] of [
        ['Full', 'full'],
        ['Reduced', 'reduced'],
        ['System', resolved],
      ] as const) {
        await choice(page, name).click();
        await expect(root(page)).toHaveAttribute('data-motion', result);
        for (const other of CHOICES)
          await expect(choice(page, other)).toHaveAttribute('aria-pressed', String(other === name));

        await openSettings(page);
        await expect(root(page)).toHaveAttribute('data-motion', result);
        await expect(choice(page, name)).toHaveAttribute('aria-pressed', 'true');
      }
    });

    for (const [saved, result] of [
      [null, resolved],
      ['full', 'full'],
      ['reduced', 'reduced'],
      ['nonsense', resolved],
    ] as const) {
      test(`${saved ?? 'nothing'} saved is settled before the first paint`, async ({ page }) => {
        if (saved) await save(page, saved);
        await page.addInitScript(() => {
          const history: { value: string | undefined; hasBody: boolean }[] = [];
          Object.assign(window, { __history: history });
          // The document element arrives after this script, so watch the document.
          new MutationObserver(() => {
            const value = document.documentElement?.dataset.motion;
            if (value !== history.at(-1)?.value) history.push({ value, hasBody: !!document.body });
          }).observe(document, { attributes: true, childList: true, subtree: true });
        });
        const problems: string[] = [];
        page.on('console', (message) => {
          if (/hydrat/i.test(message.text())) problems.push(message.text());
        });
        page.on('pageerror', (error) => problems.push(error.message));
        await page.goto('/');
        await expect(page.getByRole('button', { name: /^Open profile for / })).toBeVisible({
          timeout: 15_000,
        });

        // Set once, while there was nothing to paint, and never touched again.
        const history = await page.evaluate(
          () =>
            (window as unknown as { __history: { value?: string; hasBody: boolean }[] }).__history,
        );
        expect(history.filter(({ value }) => value)).toEqual([{ value: result, hasBody: false }]);
        expect(problems).toEqual([]);
      });
    }
  });
}

test('System follows the system while the page is open, a choice does not', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSettings(page);
  await expect(root(page)).toHaveAttribute('data-motion', 'full');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(root(page)).toHaveAttribute('data-motion', 'reduced');

  await choice(page, 'Full').click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(root(page)).toHaveAttribute('data-motion', 'full');
});

test.describe('reduced', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const route of ROUTES) {
    test(`${route} fades in and nothing on it moves`, async ({ page, isMobile }) => {
      await watch(page);
      await page.goto(route);
      await page.waitForLoadState('load');
      // Past the longest entrance, the card deal.
      await page.waitForTimeout(1200);

      const { moved, loops, faded } = await seen(page);
      expect(moved).toEqual([]);
      expect(loops).toEqual([]);
      // Pages with no entrance: the credits, and the note phones get instead of a game.
      if (!route.startsWith('/credits') && !(isMobile && route === '/games/doom'))
        expect(faded).not.toEqual([]);
    });
  }

  test('the credits can be read to the end, and closed there', async ({ page }) => {
    await page.goto('/credits-tech');
    const lines = page.locator(`${byClass('roll')} > *`);
    await expect(lines.first()).toBeInViewport();
    await lines.last().scrollIntoViewIfNeeded();
    await expect(lines.last()).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Close credits' })).toBeInViewport({ ratio: 1 });
  });

  test('the projects page shows every badge once', async ({ page }) => {
    // Real badges are this size. Without them the row would always fit.
    await page.route('https://img.shields.io/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="28"/>',
      }),
    );
    await page.goto('/projects');
    const badges = page.locator(byClass('techItem'));
    await expect(badges.filter({ visible: true })).toHaveCount(4);
    for (const name of ['Python', 'Java', 'HTML & CSS', 'JavaScript'])
      await expect(page.getByRole('img', { name, exact: true })).toBeInViewport({ ratio: 1 });
  });
});

test('full motion moves, so the checks above can fail', async ({ page }) => {
  await watch(page);
  await page.goto('/projects');
  await page.waitForTimeout(1000);
  const { moved, loops, faded } = await seen(page);
  expect(moved.join()).toContain('window');
  expect(loops.join()).toContain('carousel');
  expect(faded).not.toEqual([]);
});

test.describe('Full over a system that asks for less', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('starts the ripples, and Reduced stops them again', async ({ page, isMobile }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'sorosfebria-animation-layers',
        JSON.stringify([
          { id: 'circle-ripples', enabled: true },
          { id: 'water-ripples', enabled: true },
        ]),
      ),
    );
    const circles = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.playState === 'running' &&
                (animation.effect as KeyframeEffect).target instanceof SVGCircleElement &&
                animation.effect!.getTiming().iterations === Infinity,
            ).length,
      );
    /** The water library draws on a canvas it adds to the page. */
    const water = page.locator('.crt > canvas');

    await openSettings(page);
    expect(await circles()).toBe(0);
    await expect(water).toHaveCount(0);

    await choice(page, 'Full').click();
    await expect.poll(circles).toBeGreaterThan(0);
    // On a touch screen the water waits for the next touch.
    if (isMobile) await choice(page, 'Full').click();
    await expect(water).toHaveCount(1, { timeout: 15_000 });

    await choice(page, 'Reduced').click();
    await expect.poll(circles).toBe(0);
    await expect(water).toHaveCount(0);
  });

  test('the open Guide follows the choice straight away', async ({ page }) => {
    await watch(page);
    await openSettings(page);
    expect((await seen(page)).moved).toEqual([]);

    const visit = async (name: string) => {
      await guide(page).getByRole('navigation').getByRole('button', { name, exact: true }).click();
      await page.waitForTimeout(1000);
    };
    await choice(page, 'Full').click();
    await visit('Achievements');
    expect((await seen(page)).moved).not.toEqual([]);

    await visit('Settings');
    await choice(page, 'Reduced').click();
    // The ripple of hover effects from the last click settles first.
    await page.waitForTimeout(500);
    await forget(page);
    await visit('Achievements');
    await page.keyboard.press('Escape');
    await expect(guide(page)).toBeHidden();
    const { moved, faded } = await seen(page);
    expect(moved).toEqual([]);
    expect(faded).not.toEqual([]);
  });
});

for (const [name, viewport] of Object.entries({
  'this device': null,
  'a small phone': { width: 360, height: 640 },
  'a landscape phone': { width: 844, height: 390 },
})) {
  test(`the choices fit and work by touch or mouse on ${name}`, async ({ page, isMobile }) => {
    if (viewport) await page.setViewportSize(viewport);
    await openSettings(page);
    await page.waitForTimeout(500);
    const { width, height } = page.viewportSize()!;
    for (const option of CHOICES) {
      const button = choice(page, option);
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      if (width <= 768 || height <= 500) expect(box.height).toBeGreaterThanOrEqual(44);
      await (isMobile ? button.tap() : button.click());
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    }
  });
}

test('the choices work by keyboard', async ({ page }) => {
  await openSettings(page);
  await guide(page).getByRole('switch', { name: 'Toggle CRT filter' }).focus();
  for (const [name, key] of [
    ['System', 'Enter'],
    ['Full', 'Space'],
    ['Reduced', 'Enter'],
  ] as const) {
    await page.keyboard.press('Tab');
    await expect(choice(page, name)).toBeFocused();
    await page.keyboard.press(key);
    await expect(choice(page, name)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(root(page)).toHaveAttribute('data-motion', 'reduced');
});

test('the choices work by controller', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Controllers work in the desktop layout only');
  await page.addInitScript(() => {
    const held = new Set<number>();
    Object.assign(window, { __held: held });
    navigator.getGamepads = () => [
      {
        id: 'Test pad',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: performance.now(),
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({
          pressed: held.has(i),
          touched: held.has(i),
          value: held.has(i) ? 1 : 0,
        })),
      } as unknown as Gamepad,
    ];
  });
  /** Held for whole frames, because the pad is polled once per frame. */
  const press = (button: 'A' | 'down' | 'right') =>
    page.evaluate(async (b) => {
      const { __held: held } = window as unknown as { __held: Set<number> };
      const frames = async () => {
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      };
      held.add(b);
      await frames();
      held.delete(b);
      await frames();
    }, { A: 0, down: 13, right: 15 }[button]);

  await openSettings(page);
  await page.waitForTimeout(500);
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  await guide(page).getByRole('switch', { name: 'Toggle CRT filter' }).focus();
  await press('down');
  const options = guide(page).getByRole('group', { name: 'Motion' });
  await expect(options.locator(':focus')).toHaveCount(1);
  for (let i = 0; i < 2; i++) if (!(await isFocused(page, 'Reduced'))) await press('right');
  await expect(choice(page, 'Reduced')).toBeFocused();
  await press('A');
  await expect(root(page)).toHaveAttribute('data-motion', 'reduced');
});

const isFocused = (page: Page, name: Choice) =>
  choice(page, name).evaluate((el) => el === document.activeElement);

for (const [saved, moves] of [
  ['reduced', false],
  ['full', true],
] as const) {
  // The system says the opposite, so only the visitor's choice can explain it.
  test.describe(`the media player on ${saved}`, () => {
    test.use({ contextOptions: { reducedMotion: moves ? 'reduce' : 'no-preference' } });

    test(moves ? 'slides its drawers' : 'only fades', async ({ page }) => {
      await page.route('**/api/trpc/**getCatalog**', (route) => {
        const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
        const catalog = [
          {
            source: 'audio',
            id: 't',
            name: 'Track',
            artist: 'Artist',
            url: '/assets/audio/ps2_ding.wav',
            duration: 1,
          },
        ];
        return route.fulfill({
          json: procedures.map((name) => ({
            result: { data: name === 'audio.getCatalog' ? catalog : (ANSWERS[name] ?? null) },
          })),
        });
      });
      await save(page, saved);
      await watch(page);
      await page.goto('/');
      await expect(page.getByRole('button', { name: /^Open profile for / })).toBeVisible();
      await page.waitForTimeout(1500);
      await forget(page);

      await page.getByRole('button', { name: 'Show Music Player' }).click();
      const player = page.locator('#wmp-player-portal');
      const drawer = player.getByRole('button', { name: 'Open playlist' }).first();
      await expect(drawer).toBeVisible({ timeout: 15_000 });
      await drawer.click();
      await expect(player.getByRole('button', { name: /^Track/ })).toBeVisible();
      await page.waitForTimeout(500);

      const { moved, loops, faded } = await seen(page);
      const inPlayer = (names: string[]) => names.filter((name) => /WMP/.test(name));
      expect(inPlayer(faded)).not.toEqual([]);
      if (moves) {
        expect(inPlayer(moved)).not.toEqual([]);
        expect(inPlayer(loops)).not.toEqual([]);
      } else {
        expect(inPlayer(moved)).toEqual([]);
        expect(inPlayer(loops)).toEqual([]);
      }
    });
  });
}
