import init, { GameBoy, GameBoyAdvance, PadKey } from 'boytacean';
import type { InsertCartridge } from './machine';
import type { PadButton } from './types';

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

/** The highest number a sound sample reaches on each. */
const GAME_BOY_SOUND_PEAK = 64;
const GAME_BOY_ADVANCE_SOUND_PEAK = 32768;

const insertGameBoyAdvance = (rom: Uint8Array) => {
  const core = new GameBoyAdvance();
  core.load_rom_wa(rom).free();
  return {
    core,
    fps: core.visual_freq(),
    soundPeak: GAME_BOY_ADVANCE_SOUND_PEAK,
    hasBattery: core.has_battery(),
  };
};

const insertGameBoy = (rom: Uint8Array) => {
  const core = new GameBoy();
  // A Game Boy Color, unless the cartridge is for the first Game Boy only.
  core.infer_mode_wa(rom);
  // `true` runs the boot ROM. Boytacean brings free ones; without it most games hang.
  core.load_unsafe(true);
  const cartridge = core.load_rom_wa(rom);
  const hasBattery = cartridge.has_battery();
  cartridge.free();
  return { core, fps: GAME_BOY_FPS, soundPeak: GAME_BOY_SOUND_PEAK, hasBattery };
};

/** The Game Boy, Game Boy Color and Game Boy Advance, played by Boytacean. */
export const insertCartridge: InsertCartridge = async (loadRom, platform) => {
  const [rom] = await Promise.all([loadRom, init()]);
  const { core, fps, soundPeak, hasBattery } =
    platform === 'gba' ? insertGameBoyAdvance(rom) : insertGameBoy(rom);
  const width = core.display_width();
  const height = core.display_height();
  const image = new ImageData(width, height);
  image.data.fill(255);

  return {
    width,
    height,
    fps,
    soundRate: core.audio_sampling_rate(),
    nextFrame: () => {
      core.next_frame();
    },
    draw: (canvas) => {
      const rgb = core.frame_buffer_eager();
      for (let from = 0, to = 0; from < rgb.length; from += 3, to += 4) {
        image.data[to] = rgb[from];
        image.data[to + 1] = rgb[from + 1];
        image.data[to + 2] = rgb[from + 2];
      }
      canvas.putImageData(image, 0, 0);
    },
    sound: () => {
      const samples = core.audio_buffer_eager(true);
      const sides = [0, 1].map(() => new Float32Array(samples.length >> 1));
      for (let i = 0; i < samples.length; i++) sides[i & 1][i >> 1] = samples[i] / soundPeak;
      return sides;
    },
    press: (button, down) => {
      const key = PAD_KEYS[button];
      if (key === undefined) return;
      if (down) core.key_press(key);
      else core.key_lift(key);
    },
    hasBattery,
    save: () => core.ram_data_eager(),
    restore: (save) => core.set_ram_data(save),
    free: () => core.free(),
  };
};
