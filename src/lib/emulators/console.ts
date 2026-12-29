import type { ConsoleGame } from '@/data/gamesList';
import type { Machine } from './machine';
import type { StartEmulator } from './types';

/** After a stall, play on from here instead of racing through what was missed. */
const MAX_FRAMES_BEHIND = 3;

/** Sound is queued this far ahead, in seconds: enough to ride out a late frame. */
const SOUND_LEAD = 0.06;
/** With more than this queued, sound lags behind the picture, so some is dropped. */
const SOUND_LEAD_MAX = 0.2;

const SAVE_EVERY_MS = 5000;

/** ROMs are stored gzipped, because servers do not compress a file type they do not know. */
const fetchRom = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  const unzipped = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(unzipped).arrayBuffer());
};

/** The cartridge's battery: what a game saves is kept in this browser. */
const openSaves = (slug: string, { hasBattery, save, restore }: Machine) => {
  const key = `game-save:${slug}`;
  if (!hasBattery) return { store: () => {} };

  let stored = '';
  try {
    stored = localStorage.getItem(key) ?? '';
    if (stored) restore(Uint8Array.from(atob(stored), (char) => char.charCodeAt(0)));
  } catch {
    // Storage is blocked, or the save is damaged. The game starts without one.
  }

  return {
    store: () => {
      let text = '';
      for (const byte of save()) text += String.fromCharCode(byte);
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
const openSound = (rate: number, startVolume: number) => {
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
    play: (sides: Float32Array<ArrayBuffer>[]) => {
      const { length } = sides[0];
      const lead = playsUntil - context.currentTime;
      if (!length || context.state !== 'running' || lead > SOUND_LEAD_MAX) return;

      const buffer = context.createBuffer(sides.length, length, rate);
      sides.forEach((samples, side) => buffer.copyToChannel(samples, side));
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
 * Runs a console's game on a canvas in the page.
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
  // Each brings a WebAssembly file along, so only the one that is needed is loaded.
  const { insertCartridge } = await (game.platform === 'nes'
    ? import('./nes')
    : import('./gameBoy'));
  const machine = await insertCartridge(fetchRom(game.romUrl), game.platform);
  const battery = openSaves(game.slug, machine);
  const sound = openSound(machine.soundRate, volume);

  const canvas = document.createElement('canvas');
  canvas.width = machine.width;
  canvas.height = machine.height;
  // It holds the focus while the game runs, as the DOS games' frame does.
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', game.title);
  const picture = canvas.getContext('2d', { alpha: false })!;

  const frameMs = 1000 / machine.fps;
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
        machine.nextFrame();
        sound.play(machine.sound());
        playedUntil += frameMs;
      }
      machine.draw(picture);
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
      if (!crashed) machine.press(button, down);
    },
    setVolume: sound.setVolume,
    stop: () => {
      if (crashed) return;
      battery.store();
      stop();
      machine.free();
    },
  };
};
