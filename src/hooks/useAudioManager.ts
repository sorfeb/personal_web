import { useRef, useCallback, useEffect } from 'react';
import { useVolume } from '@/context/VolumeContext';

const AUDIO_FILES = {
  hover: '/assets/audio/ps2_ding.wav',
  click: '/assets/audio/ps2_zing.wav',
  navigation: '/assets/audio/snd_buttonselect.wav',
  back: '/assets/audio/snd_buttonback.wav',
  panel: '/assets/audio/snd_panelright.wav',
  panelLeft: '/assets/audio/snd_panelleft.wav',
  ting: '/assets/audio/ps2_ting.wav',
  owawa: '/assets/audio/ps2_owawa.wav',
  divine: '/assets/audio/ps2_divine.wav',
  unfold: '/assets/audio/snd_panelunfold.wav',
  channelUp: '/assets/audio/snd_channelup.wav',
  channelDown: '/assets/audio/snd_channeldown.wav',
  swing: '/assets/audio/ps2_swing.wav',
  achievement: '/assets/audio/achievement-mp3-sound.mp3',
} as const;

/** Union of every pooled sound name, for components that take sound props */
export type SoundType = keyof typeof AUDIO_FILES;

/** Enough to overlap a sound with itself without cutting it off. */
const VOICES_PER_SOUND = 3;

const pool = new Map<SoundType, HTMLAudioElement[]>();
let isWarmed = false;

/**
 * One element per sound, fetched once the page is idle. It used to be three of
 * every sound during the first render: 42 downloads ahead of the page itself.
 */
const warmPool = () => {
  if (isWarmed) return;
  isWarmed = true;

  const load = () => {
    for (const sound of Object.keys(AUDIO_FILES) as SoundType[]) {
      if (pool.has(sound)) continue;
      const audio = new Audio(AUDIO_FILES[sound]);
      audio.preload = 'auto';
      pool.set(sound, [audio]);
    }
  };

  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 5000 });
  else setTimeout(load, 2000);
};

/** A free voice for the sound, adding one while under the limit. */
const takeVoice = (sound: SoundType): HTMLAudioElement => {
  const voices = pool.get(sound) ?? [];
  const free = voices.find((audio) => audio.paused);
  if (free) return free;
  if (voices.length >= VOICES_PER_SOUND) return voices[0];

  const voice = new Audio(AUDIO_FILES[sound]);
  pool.set(sound, [...voices, voice]);
  return voice;
};

export const useAudioManager = () => {
  const { volume } = useVolume();
  const volumeRef = useRef(volume);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(warmPool, []);

  const playSound = useCallback((sound: SoundType) => {
    const voice = takeVoice(sound);
    voice.volume = volumeRef.current;
    voice.currentTime = 0;
    voice.play().catch(() => {});
  }, []);

  return { playSound };
};
