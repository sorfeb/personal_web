import { useRef, useCallback, useEffect } from 'react';
import { AUDIO_FILES, PRELOADED_SOUNDS, type SoundType } from '@/constants/sounds';
import { useVolume } from '@/context/VolumeContext';

export type { SoundType };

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
    for (const sound of PRELOADED_SOUNDS) {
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
