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

/** Opens the player on two self-hosted tracks, with no database and no YouTube. */
const openPlayer = async (page: Page, skin: SkinId) => {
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
  await page.route(/youtube\.com/, (route) => route.abort());
  await page.route('**/api/trpc/**', async (route) => {
    const procedures = new URL(route.request().url()).pathname.split('/').pop()!.split(',');
    const catalog = [FIRST, SECOND].map((file, i) => ({
      source: 'audio',
      id: `t${i}`,
      name: `Track ${i + 1}`,
      artist: 'Test',
      url: `/assets/audio/${file}`,
      duration: 10,
    }));
    await route.fulfill({
      json: procedures.map((name) => ({
        result: { data: name === 'audio.getCatalog' ? catalog : null },
      })),
    });
  });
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

test('picking a track in the playlist drawer plays it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the drawer slides off a phone screen');
  await openPlayer(page, 'headspace');
  await page.getByTitle('Open playlist').first().click();

  await page.getByRole('button', { name: 'Track 2' }).click();
  await expect.poll(async () => (await track(page, SECOND))?.paused).toBe(false);
  await page.getByRole('button', { name: 'Track 1' }).click();
  await expectPlaying(page, FIRST);
});
