/** Each card behind the active one steps this much less than the one before it. */
const STEP_DECAY = 0.78;
/** Size lost per card of depth. */
const SCALE_PER_CARD = 0.11;

/**
 * Where a card sits in the stack, as unitless factors for the stylesheet.
 * `offset` is measured in steps (half a card width, see XboxDashboard.module.css),
 * so the stack keeps its proportions at every card size.
 *
 * @param depth - Cards between this one and the active one. Negative once passed.
 */
export const stackPlacement = (depth: number) => {
  const behind = Math.max(depth, 0);
  return {
    offset: Number(((1 - STEP_DECAY ** behind) / (1 - STEP_DECAY)).toFixed(4)),
    scale: Number(Math.max(1 - behind * SCALE_PER_CARD, 0).toFixed(2)),
  };
};
