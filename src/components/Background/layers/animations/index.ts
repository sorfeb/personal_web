/**
 * Animation Layer Registry
 *
 * Central registry for all available background animation layers.
 * Add new animations here to make them available in the background system.
 */

import type { AnimationLayerId, AnimationLayerProps } from '../../types';
import CircleRipples from './CircleRipples';
import WaterRipples from './WaterRipples';

/** Animation layer component type */
type AnimationLayerComponent = React.FC<AnimationLayerProps>;

/** Registry mapping animation IDs to their components */
export const ANIMATION_REGISTRY: Record<AnimationLayerId, AnimationLayerComponent> = {
  'circle-ripples': CircleRipples,
  'water-ripples': WaterRipples,
};

export { CircleRipples, WaterRipples };
