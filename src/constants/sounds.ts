/** The site's sound collection, by the console each sound came from. */
const PLAYSTATION_2 = {
  hover: '/assets/audio/ps2_ding.wav',
  click: '/assets/audio/ps2_zing.wav',
  ting: '/assets/audio/ps2_ting.wav',
  owawa: '/assets/audio/ps2_owawa.wav',
  divine: '/assets/audio/ps2_divine.wav',
  swing: '/assets/audio/ps2_swing.wav',
} as const;

const XBOX_360 = {
  navigation: '/assets/audio/snd_buttonselect.wav',
  back: '/assets/audio/snd_buttonback.wav',
  panel: '/assets/audio/snd_panelright.wav',
  panelLeft: '/assets/audio/snd_panelleft.wav',
  unfold: '/assets/audio/snd_panelunfold.wav',
  channelUp: '/assets/audio/snd_channelup.wav',
  channelDown: '/assets/audio/snd_channeldown.wav',
  achievement: '/assets/audio/achievement-mp3-sound.mp3',
} as const;

const XBOX_2001 = {
  xboxScroll: '/assets/audio/xbox_scroll.mp3',
  xboxSelect: '/assets/audio/xbox_select.mp3',
  xboxBack: '/assets/audio/xbox_back.mp3',
  xboxMenuForward: '/assets/audio/xbox_menuforward.mp3',
  xboxMenuBack: '/assets/audio/xbox_menuback.mp3',
  xboxInfoIn: '/assets/audio/xbox_infoin.mp3',
  xboxInfoOut: '/assets/audio/xbox_infoout.mp3',
  xboxComplete: '/assets/audio/xbox_complete.mp3',
  xboxError: '/assets/audio/xbox_error.mp3',
  xboxDelete: '/assets/audio/xbox_delete.mp3',
  xboxKey1: '/assets/audio/xbox_key1.mp3',
  xboxKey2: '/assets/audio/xbox_key2.mp3',
} as const;

export const AUDIO_FILES = { ...PLAYSTATION_2, ...XBOX_360, ...XBOX_2001 } as const;

/** Every sound a component can ask for. */
export type SoundType = keyof typeof AUDIO_FILES;

const names = (set: Partial<Record<SoundType, string>>) => Object.keys(set) as SoundType[];

export const SOUND_SETS: readonly { console: string; sounds: readonly SoundType[] }[] = [
  { console: 'Xbox (2001)', sounds: names(XBOX_2001) },
  { console: 'Xbox 360', sounds: names(XBOX_360) },
  { console: 'PlayStation 2', sounds: names(PLAYSTATION_2) },
];

/**
 * Fetched before they are needed, because they answer a hover or a press. The 2001 set
 * is fetched when first played: most of it is only heard on the design system page.
 */
export const PRELOADED_SOUNDS: readonly SoundType[] = [...names(PLAYSTATION_2), ...names(XBOX_360)];
