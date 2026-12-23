import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const FIRST = 'Xbox 360 Initial Setup.mp3';
/** The same recording: every other sound in the repo ends within a second. */
const SECOND = `${FIRST}?second`;

/**
 * Where each control sits on a skin: the group's mapping bitmap and the colour
 * that marks the control in it. Copied from the skin manifests on purpose, so
 * the test does not trust the parser it is checking.
 */
const SKINS = {
  headspace: {
    transport: 'play_controls_map.bmp',
    window: 'minimize_close_map.bmp',
    prev: '#FF0033',
    play: '#FFFF00',
    // Its own button, drawn over Play while music plays.
    pause: '#FFFF00',
    stop: '#00FF00',
    next: '#00FFFF',
    minimize: '#FF00CC',
    close: '#CC0066',
  },
  cerulean: {
    transport: 'transport_map.bmp',
    window: 'min_close_map.bmp',
    prev: '#FF0000',
    play: '#00FF00',
    pause: '#0000FF',
    stop: '#FFFF00',
    next: '#FF00FF',
    minimize: '#FF0000',
    close: '#00FF00',
  },
} as const;

type SkinId = keyof typeof SKINS;
type Control = 'prev' | 'play' | 'pause' | 'stop' | 'next' | 'minimize' | 'close';

const AUDIO_TRACKS = [FIRST, SECOND].map((file, i) => ({
  source: 'audio',
  id: `t${i}`,
  name: `Track ${i + 1}`,
  artist: 'Test',
  url: `/assets/audio/${file}`,
  duration: 10,
}));

/** Two self-hosted tracks, no database, and nothing from any other site. */
const prepare = async (page: Page, skin: SkinId, tracks: object[] = AUDIO_TRACKS) => {
  await page.addInitScript((id) => {
    localStorage.setItem('sorosfebria-wmp-skin', id);
    // The player's audio element is never in the document, so note it here.
    const elements: HTMLMediaElement[] = [];
    Object.assign(window, { __media: elements });
    window.Audio = new Proxy(Audio, {
      construct(target, args) {
        const audio = Reflect.construct(target, args) as HTMLAudioElement;
        elements.push(audio);
        return audio;
      },
    });
  }, skin);
  const host = new URL(test.info().project.use.baseURL!).host;
  await page.route(
    (url) => url.host !== host,
    (route) => route.abort(),
  );
  const answers: Record<string, unknown> = {
    'audio.getCatalog': tracks,
    'user.getProfile': {
      id: null,
      name: 'Guest',
      avatar: 'guest_gamerpic.webp',
      gamerscore: 0,
      isGuest: true,
    },
  };
  await page.route('**/api/trpc/**', async (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    await route.fulfill({
      json: procedures.map((name) => ({ result: { data: answers[name] ?? null } })),
    });
  });
};

/** Opens the player the way /music does: by itself. */
const openPlayer = async (page: Page, skin: SkinId, tracks?: object[]) => {
  await prepare(page, skin, tracks);
  await page.goto('/music');
  await expect(page.locator('[class*="WMPButton_button__"]').first()).toBeVisible({
    timeout: 15_000,
  });
};

/** Clicks the middle of a control, found by its colour in the mapping bitmap. */
const press = async (page: Page, skin: SkinId, control: Control) => {
  const spec = SKINS[skin];
  const map = control === 'minimize' || control === 'close' ? spec.window : spec.transport;
  const point = await page.evaluate(
    async ({ src, color }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const { naturalWidth: width, naturalHeight: height } = image;

      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      const hits: { x: number; y: number }[] = [];
      for (let i = 0; i < data.length; i += 4) {
        const hex = [data[i], data[i + 1], data[i + 2]]
          .map((channel) => channel.toString(16).padStart(2, '0'))
          .join('');
        if (`#${hex.toUpperCase()}` === color)
          hits.push({ x: (i / 4) % width, y: Math.floor(i / 4 / width) });
      }
      const middle = {
        x: hits.reduce((sum, hit) => sum + hit.x, 0) / hits.length,
        y: hits.reduce((sum, hit) => sum + hit.y, 0) / hits.length,
      };
      // Nearest marked pixel: a curved control may not contain its own middle.
      hits.sort(
        (a, b) =>
          Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y),
      );

      // The group is the button drawn at exactly the bitmap's size, once the
      // window has finished scaling in.
      const element = [
        ...document.querySelectorAll<HTMLElement>('[class*="WMPButton_button__"]'),
      ].find((el) => el.offsetWidth === width && el.offsetHeight === height)!;
      const entrance = element.closest('[class*="playerWindow"]')!.getAnimations();
      await Promise.all(entrance.map((animation) => animation.finished));
      const group = element.getBoundingClientRect();
      return { x: group.x + hits[0].x + 0.5, y: group.y + hits[0].y + 0.5 };
    },
    { src: `/assets/skins/${skin}/${map}`, color: spec[control] },
  );
  await page.mouse.click(point.x, point.y);
};

/** The player's own audio, matched by file so interface sounds do not count. */
const track = (page: Page, file: string) =>
  page.evaluate((name) => {
    const { __media } = window as unknown as { __media: HTMLMediaElement[] };
    const audio = __media.find((el) => decodeURI(el.src).endsWith(`/${name}`));
    return audio ? { paused: audio.paused, time: audio.currentTime } : null;
  }, file);

const expectPlaying = async (page: Page, file: string) => {
  await expect.poll(async () => (await track(page, file))?.paused).toBe(false);
  const { time } = (await track(page, file))!;
  await expect.poll(async () => (await track(page, file))!.time).toBeGreaterThan(time + 0.3);
};

for (const skin of Object.keys(SKINS) as SkinId[]) {
  test(`the ${skin} skin's controls work`, async ({ page }) => {
    await openPlayer(page, skin);
    const face = page.locator('[class*="WMPCanvas_canvas__"]');

    await press(page, skin, 'play');
    await expectPlaying(page, FIRST);

    await press(page, skin, 'pause');
    await expect.poll(async () => (await track(page, FIRST))?.paused).toBe(true);
    const { time: pausedAt } = (await track(page, FIRST))!;
    expect(pausedAt).toBeGreaterThan(0);

    await press(page, skin, 'play');
    await expectPlaying(page, FIRST);
    expect((await track(page, FIRST))!.time).toBeGreaterThan(pausedAt);

    // Both tracks share one element, so its file says which one is on.
    await press(page, skin, 'next');
    await expect.poll(async () => (await track(page, SECOND))?.paused).toBe(false);
    await press(page, skin, 'prev');
    await expectPlaying(page, FIRST);

    await press(page, skin, 'stop');
    await expect.poll(() => track(page, FIRST)).toEqual({ paused: true, time: 0 });

    // Minimising hides the window but keeps the music.
    await press(page, skin, 'play');
    await expectPlaying(page, FIRST);
    await press(page, skin, 'minimize');
    await expect(face).toBeHidden();
    await expectPlaying(page, FIRST);
    await page.getByRole('button', { name: 'Restore player' }).click();
    await expect(face).toBeVisible();

    await press(page, skin, 'close');
    await expect(face).toHaveCount(0);
    await expect.poll(async () => (await track(page, FIRST))?.paused ?? true).toBe(true);
  });
}

test('picking a track in the playlist drawer plays it', async ({ page }) => {
  await openPlayer(page, 'headspace');
  await page.getByTitle('Open playlist').first().click();

  await page.getByRole('button', { name: 'Track 2' }).click();
  await expect.poll(async () => (await track(page, SECOND))?.paused).toBe(false);
  await page.getByRole('button', { name: 'Track 1' }).click();
  await expectPlaying(page, FIRST);
});

const control = (page: Page, name: string) =>
  page.locator('#wmp-player-portal').getByRole('button', { name, exact: true });

const slider = (page: Page, name: 'Seek' | 'Volume') =>
  page.locator('#wmp-player-portal').getByRole('slider', { name, exact: true });

/** Names of what Tab stops at in the player window, in order. */
const tabStops = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[class*="playerWindow"] :is(button, input, a)')]
      .filter((el) => el.tabIndex >= 0 && getComputedStyle(el).visibility !== 'hidden')
      .map((el) => el.getAttribute('aria-label') ?? el.textContent),
  );

const seconds = async (page: Page) => Number(await slider(page, 'Seek').inputValue());

/** Opened by the keyboard or by itself, the window ends up with focus on Play. */
const expectPlayFocused = (page: Page) =>
  expect(control(page, 'Play')).toBeFocused({ timeout: 15_000 });

const STOPS: Record<SkinId, string[]> = {
  headspace: [
    'Minimize',
    'Close',
    'Previous',
    'Play',
    'Stop',
    'Next',
    'Open volume controls',
    'Open playlist',
    'Seek',
    'Return to Full Mode',
    // The handles on the ears do the same as the two buttons above.
    'Open volume controls',
    'Open playlist',
  ],
  cerulean: ['Seek', 'Previous', 'Play', 'Pause', 'Stop', 'Next', 'Minimize', 'Close'],
};

for (const skin of Object.keys(SKINS) as SkinId[]) {
  test(`${skin}: the working controls, and nothing else, are tab stops`, async ({ page }) => {
    await openPlayer(page, skin);
    expect(await tabStops(page)).toEqual(STOPS[skin]);
  });

  test(`${skin}: Enter and Space work the controls`, async ({ page }) => {
    await openPlayer(page, skin);
    await expectPlayFocused(page);
    await page.keyboard.press('Enter');
    await expectPlaying(page, FIRST);

    // headspace swaps Play for Pause where it stands, and focus stays on that spot.
    if (skin === 'cerulean') await control(page, 'Pause').focus();
    await expect(control(page, 'Pause')).toBeFocused();
    if (skin === 'headspace')
      expect((await tabStops(page)).slice(2, 6)).toEqual(['Pause', 'Previous', 'Stop', 'Next']);
    await page.keyboard.press('Space');
    await expect.poll(async () => (await track(page, FIRST))?.paused).toBe(true);
    if (skin === 'cerulean') await control(page, 'Play').focus();
    await expectPlayFocused(page);
    await page.keyboard.press('Space');
    await expectPlaying(page, FIRST);

    await control(page, 'Next').press('Enter');
    await expect.poll(async () => (await track(page, SECOND))?.paused).toBe(false);
    await control(page, 'Previous').press('Space');
    await expectPlaying(page, FIRST);
    await control(page, 'Stop').press('Enter');
    await expect.poll(() => track(page, FIRST)).toEqual({ paused: true, time: 0 });

    await control(page, 'Minimize').press('Enter');
    await expect(control(page, 'Close')).toBeHidden();
    await page.getByRole('button', { name: 'Restore player' }).press('Enter');
    await expectPlayFocused(page);
    await control(page, 'Close').press('Space');
    await expect(page.locator('[class*="playerWindow"]')).toHaveCount(0);
  });

  test(`${skin}: hovering a control lights that one only`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'nothing hovers on a touch screen');
    await openPlayer(page, skin);
    const lit = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[class*="WMPButton_region__"] > button')]
          .filter((el) => getComputedStyle(el).backgroundImage !== 'none')
          .map((el) => el.getAttribute('aria-label')),
      );
    const group = () =>
      page.evaluate(() => {
        const play = document.querySelector('[data-control="playelement"]');
        return getComputedStyle(play!.closest('[class*="WMPButton_button__"]')!).backgroundImage;
      });

    const resting = await group();
    expect(await lit()).toEqual([]);
    for (const name of ['Next', 'Previous', 'Close']) {
      const box = (await control(page, name).boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect.poll(lit).toEqual([name]);
      expect(await group()).toBe(resting);
    }
    await page.mouse.move(5, 5);
    await expect.poll(lit).toEqual([]);
  });

  test(`${skin}: the seek bar is a slider that moves and seeks`, async ({ page }) => {
    await openPlayer(page, skin);
    const seek = slider(page, 'Seek');
    await expect(seek).toHaveAttribute('aria-valuetext', '0:00 of 0:49');

    await seek.press('ArrowRight');
    await seek.press('ArrowUp');
    await expect(seek).toHaveAttribute('aria-valuetext', '0:10 of 0:49');
    await expect.poll(async () => (await track(page, FIRST))!.time).toBeCloseTo(10, 0);
    await seek.press('ArrowLeft');
    await seek.press('ArrowDown');
    await seek.press('ArrowDown');
    expect(await seconds(page)).toBe(0);

    // The thumb is drawn where the pointer went, along the whole bar.
    const bar = (await seek.boundingBox())!;
    const thumb = page.locator('[data-control="seek"] + div > [class*="thumb"]');
    for (const part of [0.25, 0.75]) {
      const x = bar.x + bar.width * part;
      await page.mouse.click(x, bar.y + bar.height / 2);
      const middle = await thumb.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return box.x + box.width / 2;
      });
      expect(Math.abs(middle - x)).toBeLessThan(4);
      const time = (await track(page, FIRST))!.time;
      expect(time / 49).toBeGreaterThan(part - 0.1);
      expect(time / 49).toBeLessThan(part + 0.1);
    }
    if (skin === 'cerulean') {
      const readout = page.locator('[class*="WMPSubview_text__"]').filter({ hasText: /^\d:\d\d$/ });
      await expect(readout).toHaveText(/^0:3\d$/);
    }
  });
}

test('volume is a slider in the drawer that opens for it', async ({ page }) => {
  await openPlayer(page, 'headspace');
  await expect(slider(page, 'Volume')).toBeHidden();
  // The handle on the ear, by pointer: drawers sit at a negative z-index.
  await control(page, 'Open volume controls').last().click();

  const volume = slider(page, 'Volume');
  await expect(volume).toHaveAttribute('aria-valuetext', '75%');
  const loudness = () =>
    page.evaluate(
      () =>
        (window as unknown as { __media: HTMLMediaElement[] }).__media.find((el) =>
          el.src.includes('Initial'),
        )!.volume,
    );
  const before = await loudness();
  await volume.press('ArrowLeft');
  await expect(volume).toHaveAttribute('aria-valuetext', '70%');
  await expect.poll(loudness).toBeLessThan(before);
  await volume.press('Home');
  await expect.poll(loudness).toBe(0);

  await volume.click();
  await expect(volume).toHaveAttribute('aria-valuetext', '50%');

  // Balance and the equalizer sit beside it and change nothing, so they are only drawn.
  expect(await tabStops(page)).toHaveLength(STOPS.headspace.length + 2);
  await control(page, 'Close volume controls').nth(2).press('Enter');
  await expect(volume).toBeHidden();
  await expect(control(page, 'Open volume controls').first()).toBeFocused();
});

test('the playlist is out of the tab order until its drawer opens', async ({ page }) => {
  await openPlayer(page, 'headspace');
  const row = page.getByRole('button', { name: 'Track 1' });
  await expect(row).toBeHidden();

  await control(page, 'Open playlist').first().press('Enter');
  await expect(row).toBeVisible();
  expect((await tabStops(page)).slice(-2)).toEqual(['Track 1Test', 'Track 2Test']);

  // The drawer's own X slides away with it, so focus moves to the button that stays.
  await control(page, 'Close playlist').nth(2).press('Enter');
  await expect(row).toBeHidden();
  await expect(control(page, 'Open playlist').first()).toBeFocused();
});

test('seeking a YouTube track that has not played yet does not start it', async ({ page }) => {
  await prepare(page, 'headspace', [
    { source: 'youtube', id: 'y', name: 'Video', youtubeVideoId: 'abcdefghijk' },
  ]);
  // Stands in for YouTube, which this suite never contacts.
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        window.__calls = [];
        window.YT = { Player: function (el, { events }) {
          const call = (name) => (...args) => { window.__calls.push([name, ...args]); };
          const player = {
            getDuration: () => 100, getCurrentTime: () => 0, setVolume() {}, destroy() {},
            playVideo: call('play'), pauseVideo: call('pause'), seekTo: call('seekTo'),
            loadVideoById: call('load'),
            cueVideoById(...args) { call('cue')(...args); events.onStateChange({ data: 5 }); },
          };
          setTimeout(() => events.onReady({ target: player }));
          return player;
        } };
        window.onYouTubeIframeAPIReady();`,
    }),
  );
  await page.goto('/music');
  await expect(slider(page, 'Seek')).toHaveAttribute('max', '100', { timeout: 15_000 });
  await slider(page, 'Seek').press('ArrowRight');
  const calls = await page.evaluate(() => (window as unknown as { __calls: unknown[] }).__calls);
  expect(calls).toContainEqual(['cue', 'abcdefghijk', 5]);
  expect(JSON.stringify(calls)).not.toContain('seekTo');
});

test.describe('moving the window', () => {
  /** The head: what is always drawn, unlike the window's mostly clear canvas. */
  const head = async (page: Page) => {
    const window = page.locator('[class*="playerWindow"]');
    await window.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    return (await window.locator('[class*="subview"]').first().boundingBox())!;
  };

  const drag = async (
    page: Page,
    touch: boolean,
    from: { x: number; y: number },
    to: { x: number; y: number },
  ) => {
    if (!touch) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 5 });
      await page.mouse.up();
      return;
    }
    // Real touches, so the browser gets its chance to scroll instead.
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: object[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points as never });
    await send('touchStart', [from]);
    for (let i = 1; i <= 5; i++) {
      await send('touchMove', [
        { x: from.x + ((to.x - from.x) * i) / 5, y: from.y + ((to.y - from.y) * i) / 5 },
      ]);
    }
    await send('touchEnd', []);
    await cdp.detach();
  };

  test('it follows the pointer and the page stays put', async ({ page, isMobile }) => {
    await openPlayer(page, 'headspace');
    const start = await head(page);
    const chin = { x: start.x + 117, y: start.y + 330 };
    const scroll = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('*')].reduce((sum, el) => sum + el.scrollTop, scrollY),
      );
    const before = await scroll();

    await drag(page, isMobile, chin, { x: chin.x + 40, y: chin.y - 120 });
    const end = await head(page);
    expect(end.x - start.x).toBeCloseTo(40, 0);
    expect(end.y - start.y).toBeCloseTo(-120, 0);
    expect(await scroll()).toBe(before);
  });

  test('controls and sliders do not drag it', async ({ page, isMobile }) => {
    await openPlayer(page, 'headspace');
    await control(page, 'Open playlist').first().press('Enter');
    await page.waitForTimeout(300);
    const start = await head(page);
    const grips = [
      control(page, 'Next'),
      slider(page, 'Seek'),
      page.getByRole('button', { name: 'Track 1' }),
    ];
    for (const grip of grips) {
      const box = (await grip.boundingBox())!;
      const from = { x: box.x + box.width - 10, y: box.y + box.height / 2 };
      await drag(page, isMobile, from, { x: from.x - 60, y: from.y + 60 });
      expect(await head(page)).toEqual(start);
    }
    expect(await seconds(page)).toBeLessThan(49);
  });

  test('no corner takes it out of reach', async ({ page, isMobile }) => {
    await openPlayer(page, 'headspace');
    const { width, height } = page.viewportSize()!;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      // Three pulls, since one cannot cross a phone: from what is left in view.
      for (let i = 0; i < 3; i++) {
        const box = await head(page);
        const left = Math.max(box.x, 0);
        const top = Math.max(box.y, 0);
        const from = {
          x: (left + Math.min(box.x + box.width, width)) / 2,
          y: (top + Math.min(box.y + box.height, height)) / 2,
        };
        await drag(page, isMobile, from, {
          x: x > 0 ? width - 1 : 1,
          y: y > 0 ? height - 1 : 1,
        });
      }
      const box = await head(page);
      const visible = {
        x: Math.min(box.x + box.width, width) - Math.max(box.x, 0),
        y: Math.min(box.y + box.height, height) - Math.max(box.y, 0),
      };
      expect(visible.x).toBeGreaterThanOrEqual(95);
      expect(visible.y).toBeGreaterThanOrEqual(95);
    }

    // Nor does a smaller window, or coming back to one.
    await page.setViewportSize({ width: 400, height: 400 });
    const box = await head(page);
    expect(box.x).toBeLessThanOrEqual(400 - 95);
    expect(box.y).toBeLessThanOrEqual(400 - 95);
    expect(box.x + box.width).toBeGreaterThanOrEqual(95);
  });

  test('on a phone it moves aside for the playlist and back', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'a wide screen has room for the drawer');
    await openPlayer(page, 'headspace');
    const start = await head(page);
    await control(page, 'Open playlist').first().tap();

    const { width } = page.viewportSize()!;
    const row = page.getByRole('button', { name: 'Track 2' });
    await expect
      .poll(async () => {
        const box = await row.boundingBox();
        return box !== null && box.x >= 0 && box.x + box.width <= width;
      })
      .toBe(true);
    await row.tap();
    await expect.poll(async () => (await track(page, SECOND))?.paused).toBe(false);

    await control(page, 'Close playlist').nth(2).tap();
    await expect(row).toBeHidden();
    expect(await head(page)).toEqual(start);
  });
});

/** The same journey by keyboard and by a simulated controller. */
test.describe('without a pointer', () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'controller and arrow keys belong to the desktop layout');
  });

  const PAD: Record<string, number> = {
    A: 0,
    B: 1,
    X: 2,
    ArrowUp: 12,
    ArrowDown: 13,
    ArrowLeft: 14,
    ArrowRight: 15,
  };

  const connectPad = (page: Page) =>
    page.addInitScript(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      const pad = { id: 'pad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
      Object.assign(window, { __pad: pad });
      navigator.getGamepads = () => [pad as unknown as Gamepad];
      window.addEventListener('load', () => window.dispatchEvent(new Event('gamepadconnected')));
    });

  /** Held and let go inside the page, each for at least one frame of polling. */
  const pressPad = (page: Page, name: string) =>
    page.evaluate(async (index) => {
      const { __pad } = window as unknown as { __pad: { buttons: { pressed: boolean }[] } };
      for (const pressed of [true, false]) {
        __pad.buttons[index].pressed = pressed;
        await new Promise((resolve) => setTimeout(resolve, 80));
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    }, PAD[name]);

  test('the keyboard opens it on Play and gets its place back', async ({ page }) => {
    await prepare(page, 'headspace');
    await page.goto('/');
    const music = page.getByRole('button', { name: 'Show Music Player' });
    await music.focus();
    await page.keyboard.press('Enter');
    await expectPlayFocused(page);
    await page.keyboard.press('Escape');
    await expect(music).toBeFocused();

    // Again by its own button, now that everything is loaded.
    await page.keyboard.press('Enter');
    await expectPlayFocused(page);
    await control(page, 'Close').press('Enter');
    await expect(music).toBeFocused();
  });

  test('a click opens it without taking focus', async ({ page }) => {
    await prepare(page, 'headspace');
    await page.goto('/');
    await page.getByRole('button', { name: 'Show Music Player' }).click();
    await expect(control(page, 'Play')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(300);
    await expect(control(page, 'Play')).not.toBeFocused();
    // The first arrow enters at Play.
    await page.keyboard.press('ArrowRight');
    await expectPlayFocused(page);
  });

  test('X opens, B closes, and X brings back a minimised player', async ({ page }) => {
    await connectPad(page);
    await prepare(page, 'headspace');
    await page.goto('/');
    await page.waitForSelector('html[data-input]');
    await pressPad(page, 'ArrowRight');
    const card = page.getByRole('link', { name: 'Profile' });
    await expect(card).toBeFocused();

    await pressPad(page, 'X');
    await expectPlayFocused(page);
    await pressPad(page, 'A');
    await expectPlaying(page, FIRST);
    await pressPad(page, 'B');
    await expect(card).toBeFocused();

    await pressPad(page, 'X');
    await expectPlayFocused(page);
    await control(page, 'Minimize').focus();
    await pressPad(page, 'A');
    await expect(page.getByRole('button', { name: 'Restore player' })).toBeVisible();
    await expect(card).toBeFocused();

    // The D-pad still belongs to the cards and blades.
    await pressPad(page, 'ArrowRight');
    await expect(page.getByRole('tabpanel')).toContainText('3 of 5');
    await pressPad(page, 'ArrowDown');
    await expect(page.getByRole('tab', { name: 'Games' })).toHaveAttribute('aria-selected', 'true');

    await pressPad(page, 'X');
    await expectPlayFocused(page);
    await pressPad(page, 'B');
    await expect(page.locator('[class*="playerWindow"]')).toHaveCount(0);
  });

  for (const skin of Object.keys(SKINS) as SkinId[]) {
    test(`${skin}: left and right move a slider, up and down leave it`, async ({ page }) => {
      await connectPad(page);
      await openPlayer(page, skin);
      await expect(slider(page, 'Seek')).not.toHaveAttribute('max', '0');
      const seek = slider(page, 'Seek');
      for (const way of ['ArrowUp', 'ArrowDown']) {
        await seek.focus();
        const before = await seconds(page);
        await pressPad(page, 'ArrowRight');
        await expect(seek).toBeFocused();
        expect(await seconds(page)).toBe(before + 5);
        await pressPad(page, way);
        // Nothing lies above cerulean's but the skin picker, which counts too.
        await expect(seek).not.toBeFocused();
      }
    });

    test(`${skin}: the arrows reach every control`, async ({ page }) => {
      await connectPad(page);
      await openPlayer(page, skin);
      if (skin === 'headspace') {
        await control(page, 'Open playlist').first().press('Enter');
        await control(page, 'Open volume controls').first().press('Enter');
        await page.waitForTimeout(300);
      }
      // Walk outwards from Play, trying every direction from every control found.
      const mark = () =>
        page.evaluate(() => {
          const all = [
            ...document.querySelectorAll('#wmp-player-portal :is(button, input)'),
          ] as HTMLElement[];
          return all.indexOf(document.activeElement as HTMLElement);
        });
      const go = (index: number) =>
        page.evaluate(
          (i) =>
            document
              .querySelectorAll<HTMLElement>('#wmp-player-portal :is(button, input)')
              [i].focus(),
          index,
        );
      const total = await page.evaluate(
        () =>
          [...document.querySelectorAll('#wmp-player-portal :is(button, input)')].filter(
            (el) => getComputedStyle(el).visibility !== 'hidden',
          ).length,
      );

      await control(page, 'Play').focus();
      const seen = new Set([await mark()]);
      for (const from of seen) {
        if (seen.size === total) break;
        for (const way of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
          await go(from);
          await pressPad(page, way);
          seen.add(await mark());
        }
      }
      expect(seen.size).toBe(total);
    });
  }
});

test('nothing in the player animates for someone who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPlayer(page, 'headspace');
  await control(page, 'Open playlist').first().press('Enter');
  const running = await page.evaluate(
    () => document.querySelector('#wmp-player-portal')!.getAnimations({ subtree: true }).length,
  );
  expect(running).toBe(0);
});
