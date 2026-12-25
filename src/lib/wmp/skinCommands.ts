/**
 * What a skin's button means, read from its `onClick`.
 *
 * WMP ran these as JScript. Skins come from strangers, so nothing is run here:
 * the few calls that every skin shares are recognised, and the rest are left
 * alone. A button whose script does something else stays part of the picture.
 */

import type { SkinCommand } from '@/types/wmp';

const PLAY = /player\.controls\.play\s*\(/i;
const PAUSE = /player\.controls\.pause\s*\(/i;

const COMMANDS: [RegExp, SkinCommand][] = [
  [PLAY, 'playelement'],
  [PAUSE, 'pausebutton'],
  [/player\.controls\.stop\s*\(/i, 'stopelement'],
  [/player\.controls\.next\s*\(/i, 'nextelement'],
  [/player\.controls\.previous\s*\(/i, 'prevelement'],
  [/player\.settings\.mute\s*=[^=]/i, 'mute'],
  [/view\.minimize\s*\(/i, 'minimize'],
  [/view\.returnToMediaCenter\s*\(/i, 'returnToMediaCenter'],
  [/view\.close\s*\(/i, 'close'],
];

export const commandFromScript = (script: string | undefined): SkinCommand | undefined => {
  if (!script) return undefined;
  if (PLAY.test(script) && PAUSE.test(script)) return 'playpause';
  return COMMANDS.find(([pattern]) => pattern.test(script))?.[1];
};

/** The commands that make a window the player itself, not a preview or a panel. */
export const startsPlayback = (command: SkinCommand | undefined): boolean =>
  command === 'playelement' || command === 'playpause';
