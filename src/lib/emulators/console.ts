import init, { GameBoy, GameBoyAdvance, PadKey } from 'boytacean';
import type { ConsoleGame } from '@/data/gamesList';
import type { PadButton, StartEmulator } from './types';

const PAD_KEYS: Partial<Record<PadButton, PadKey>> = {
  up: PadKey.Up,
  down: PadKey.Down,
  left: PadKey.Left,
  right: PadKey.Right,
  a: PadKey.A,
  b: PadKey.B,
  l: PadKey.L,
  r: PadKey.R,
  start: PadKey.Start,
  select: PadKey.Select,
};

/** The Game Boy's screen draws one frame per 70,224 ticks of its 4.19 MHz clock. */
const GAME_BOY_FPS = 4194304 / 70224;

/** After a stall, play on from here instead of racing through what was missed. */
const MAX_FRAMES_BEHIND = 3;

/** Sound is queued this far ahead, in seconds: enough to ride out a late frame. */
const SOUND_LEAD = 0.06;
/** With more than this queued, sound lags behind the picture, so some is dropped. */
const SOUND_LEAD_MAX = 0.2;

const SAVE_EVERY_MS = 5000;

interface Machine {
  core: GameBoy | GameBoyAdvance;
  fps: number;
  /** The highest number a sound sample reaches. */
  soundPeak: number;
  /** Whether the cartridge had a battery to keep its saves. */
  saves: boolean;
}

const insertCartridge = (platform: ConsoleGame['platform'], rom: Uint8Array): Machine => {
  if (platform === 'gba') {
    const core = new GameBoyAdvance();
    core.load_rom_wa(rom).free();
    return { core, fps: core.visual_freq(), soundPeak: 32768, saves: core.has_battery() };
  }
  const core = new GameBoy();
  // A Game Boy Color, unless the cartridge is for the first Game Boy only.
  core.infer_mode_wa(rom);
  // `true` runs the boot ROM. Boytacean brings free ones; without it most games hang.
  core.load_unsafe(true);
  const cartridge = core.load_rom_wa(rom);
  const saves = cartridge.has_battery();
  cartridge.free();
  return { core, fps: GAME_BOY_FPS, soundPeak: 64, saves };
};

/** ROMs are stored gzipped, because servers do not compress a file type they do not know. */
const fetchRom = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  const unzipped = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(unzipped).arrayBuffer());
};

/** The cartridge's battery: what a game saves is kept in this browser. */
const openSaves = (slug: string, { core, saves }: Machine) => {
  const key = `game-save:${slug}`;
  if (!saves) return { store: () => {} };

  let stored = '';
  try {
    stored = localStorage.getItem(key) ?? '';
    if (stored) core.set_ram_data(Uint8Array.from(atob(stored), (char) => char.charCodeAt(0)));
  } catch {
    // Storage is blocked, or the save is damaged. The game starts without one.
  }

  return {
    store: () => {
      let text = '';
      for (const byte of core.ram_data_eager()) text += String.fromCharCode(byte);
      const next = btoa(text);
      if (next === stored) return;
      stored = next;
      try {
        localStorage.setItem(key, next);
      } catch {
        // Storage is full or blocked. The game goes on; the save lasts as long as it does.
      }
    },
  };
};

/** Queues the machine's sound samples so that they play without gaps. */
const openSound = (rate: number, peak: number, startVolume: number) => {
  // At the machine's own rate: resampling each piece by itself would click at every seam.
  const context = new AudioContext({ sampleRate: rate });
  const gain = context.createGain();
  gain.gain.value = startVolume;
  gain.connect(context.destination);
  let playsUntil = 0;

  // Loading may have outlasted the press on Start that lets a page make sound.
  const wake = () => {
    if (context.state === 'suspended') void context.resume();
  };
  const PRESSES = ['pointerup', 'keydown'] as const;
  PRESSES.forEach((type) => window.addEventListener(type, wake, { capture: true }));
  wake();

  return {
    play: (samples: Int16Array) => {
      const length = samples.length >> 1;
      const lead = playsUntil - context.currentTime;
      if (!length || context.state !== 'running' || lead > SOUND_LEAD_MAX) return;

      const buffer = context.createBuffer(2, length, rate);
      for (const side of [0, 1]) {
        const channel = buffer.getChannelData(side);
        for (let i = 0; i < length; i++) channel[i] = samples[i * 2 + side] / peak;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      if (lead < 0) playsUntil = context.currentTime + SOUND_LEAD;
      source.start(playsUntil);
      playsUntil += length / rate;
    },
    setVolume: (volume: number) => {
      gain.gain.value = volume;
    },
    close: () => {
      PRESSES.forEach((type) => window.removeEventListener(type, wake, { capture: true }));
      void context.close();
    },
  };
};

/**
 * Runs a Game Boy or Game Boy Advance game with Boytacean, on a canvas in the page.
 *
 * One turn of the loop runs as many of the machine's frames as time has passed for,
 * so a game keeps its speed on a 144 Hz screen. The browser stops the loop in a hidden
 * tab, which pauses the game.
 */
export const startConsole: StartEmulator<ConsoleGame> = async ({
  game,
  screen,
  volume,
  onStatus,
}) => {
  const [rom] = await Promise.all([fetchRom(game.romUrl), init()]);
  const machine = insertCartridge(game.platform, rom);
  const { core, fps } = machine;
  const battery = openSaves(game.slug, machine);
  const sound = openSound(core.audio_sampling_rate(), machine.soundPeak, volume);

  const canvas = document.createElement('canvas');
  canvas.width = core.display_width();
  canvas.height = core.display_height();
  // It holds the focus while the game runs, as the DOS games' frame does.
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', game.title);
  const picture = canvas.getContext('2d', { alpha: false })!;
  const image = picture.createImageData(canvas.width, canvas.height);
  image.data.fill(255);

  const draw = () => {
    const rgb = core.frame_buffer_eager();
    for (let from = 0, to = 0; from < rgb.length; from += 3, to += 4) {
      image.data[to] = rgb[from];
      image.data[to + 1] = rgb[from + 1];
      image.data[to + 2] = rgb[from + 2];
    }
    picture.putImageData(image, 0, 0);
  };

  const frameMs = 1000 / fps;
  let loop = 0;
  let playedUntil = performance.now();
  let savedAt = playedUntil;
  let crashed = false;

  const stop = () => {
    cancelAnimationFrame(loop);
    window.removeEventListener('pagehide', battery.store);
    sound.close();
    canvas.remove();
  };

  const turn = (now: number) => {
    loop = requestAnimationFrame(turn);
    playedUntil = Math.max(playedUntil, now - MAX_FRAMES_BEHIND * frameMs);
    if (now - playedUntil < frameMs) return;
    try {
      while (now - playedUntil >= frameMs) {
        core.next_frame();
        sound.play(core.audio_buffer_eager(true));
        playedUntil += frameMs;
      }
      draw();
    } catch (error) {
      // Nothing may touch the emulator after this.
      crashed = true;
      console.error(error);
      stop();
      onStatus('failed');
      return;
    }
    if (now - savedAt > SAVE_EVERY_MS) {
      savedAt = now;
      battery.store();
    }
  };

  window.addEventListener('pagehide', battery.store);
  screen.replaceChildren(canvas);
  onStatus('running');
  canvas.focus({ preventScroll: true });
  loop = requestAnimationFrame(turn);

  return {
    press: (button, down) => {
      const key = PAD_KEYS[button];
      if (key === undefined || crashed) return;
      if (down) core.key_press(key);
      else core.key_lift(key);
    },
    setVolume: sound.setVolume,
    stop: () => {
      if (crashed) return;
      battery.store();
      stop();
      core.free();
    },
  };
};
