import type { AnimationLayerId } from '../../../../../../components/Background/types';

/** The ripples a visitor can switch on. Wallpapers come from `src/data/backgrounds.ts`. */
export const ANIMATION_OPTIONS: { id: AnimationLayerId; name: string }[] = [
  { id: 'circle-ripples', name: 'Circle Ripples' },
  { id: 'water-ripples', name: 'Water Ripples' },
];
