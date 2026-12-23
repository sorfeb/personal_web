/**
 * Shared DOM ids wiring the blade menu (tablist) to the card area (tabpanel).
 *
 * The blade menu and the dashboard are sibling components, so the WAI-ARIA tabs
 * relationship (`aria-controls` / `aria-labelledby`) has to be expressed through
 * ids both sides agree on rather than through props.
 */

/** Stable id for the tab representing the blade at `index`. */
export const bladeTabId = (index: number): string => `blade-tab-${index}`;

/** Stable id for the single card area the blades control. */
export const DASHBOARD_PANEL_ID = 'dashboard-panel';

/**
 * Input-router scope shared by the blade menu and the card stack.
 *
 * They are siblings that each own half of the same navigation — blades handle
 * `up`/`down`, cards handle `left`/`right` — so they contribute to one scope
 * instead of pushing two and competing for the top of the stack.
 */
export const DASHBOARD_SCOPE_ID = 'dashboard';

/**
 * When the cards are a grid instead of a stack. The media query in
 * XboxDashboard.module.css draws it; this copy only switches off left/right input.
 */
export const CARD_GRID_QUERY = '(width <= 768px) and (height > 500px)';

/**
 * The link of the card at the front of the stack. The blades and the cards both
 * need it, and only one of them renders it.
 */
export const getFrontCard = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#${DASHBOARD_PANEL_ID} [data-front] a`);
