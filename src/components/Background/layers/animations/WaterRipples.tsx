'use client';

import type { AnimationLayerProps } from '../../types';
import { useWaterRipples } from '@/hooks/useWaterRipples';

/** Interactive water over the wallpaper, on the dashboard only. Draws into `.crt`. */
const WaterRipples: React.FC<AnimationLayerProps> = ({ enabled, isHomePage }) => {
  useWaterRipples(enabled && isHomePage);
  return null;
};

export default WaterRipples;
