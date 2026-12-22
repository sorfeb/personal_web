import React from 'react';
import { WindowContainerProps } from './PageLayout.types';
import { getLayoutStyle } from './PageLayout.config';
import styles from './PageLayout.module.css';

/** The framed panel a page's content sits in. It is the page's scroll container. */
export const WindowContainer: React.FC<WindowContainerProps> = ({
  children,
  size,
  customDimensions,
  className = '',
}) => (
  <div className={`${styles.window} ${className}`} style={getLayoutStyle(size, customDimensions)}>
    {children}
  </div>
);
