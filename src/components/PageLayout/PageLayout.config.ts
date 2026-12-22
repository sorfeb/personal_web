import type { CSSProperties } from 'react';
import type { LayoutDimensions, LayoutSize } from './PageLayout.types';

/**
 * Widest each window gets. Below its cap a window fills the viewport minus the
 * page gutter, so no size needs a rule per breakpoint.
 */
const LAYOUT_SIZES: Record<LayoutSize, LayoutDimensions> = {
  compact: { maxWidth: '640px' },
  default: { maxWidth: '946px' },
  wide: { maxWidth: '1446px' },
  full: { maxWidth: '100%' },
  custom: {},
};

/** Custom properties read by PageLayout.module.css for both the header and the window. */
export const getLayoutStyle = (
  size: LayoutSize,
  customDimensions?: LayoutDimensions,
): CSSProperties => {
  const { width, maxWidth, height, padding } = { ...LAYOUT_SIZES[size], ...customDimensions };

  return {
    '--layout-width': width,
    '--layout-max-width': maxWidth,
    '--layout-height': height,
    '--layout-padding': padding,
  } as CSSProperties;
};
