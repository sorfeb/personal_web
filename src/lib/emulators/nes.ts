import type { InsertCartridge } from './machine';
import init, { Nes } from './tetanes/nes';
import type { PadButton } from './types';

/** By the number that wasm/nes knows them by. */
const BUTTONS: readonly PadButton[] = ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select'];

const WIDTH = 256;
const HEIGHT = 240;
/** A television hid the edges, so games leave rubbish there. */
const HIDDEN = 8;

/** Its clock: 1,789,773 ticks a second, and 29,780.5 to a frame. */
const FPS = 1789773 / 29780.5;
const SOUND_RATE = 48000;

/** The Nintendo Entertainment System, played by TetaNES. */
export const insertCartridge: InsertCartridge = async (loadRom) => {
  const [rom] = await Promise.all([loadRom, init()]);
  const core = new Nes(rom, SOUND_RATE);
  const image = new ImageData(WIDTH, HEIGHT);

  return {
    width: WIDTH - 2 * HIDDEN,
    height: HEIGHT - 2 * HIDDEN,
    fps: FPS,
    soundRate: SOUND_RATE,
    nextFrame: () => core.next_frame(),
    draw: (canvas) => {
      image.data.set(core.picture());
      canvas.putImageData(image, -HIDDEN, -HIDDEN);
    },
    sound: () => [new Float32Array(core.sound())],
    press: (button, down) => {
      const index = BUTTONS.indexOf(button);
      if (index >= 0) core.press(index, down);
    },
    hasBattery: core.has_battery(),
    save: () => core.save(),
    restore: (save) => core.restore(save),
    free: () => core.free(),
  };
};
