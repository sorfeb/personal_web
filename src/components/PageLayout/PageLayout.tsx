'use client';

import React, { useState, useId, useRef } from 'react';
import { useNavigationSound } from '../../hooks/useNavigationSound';
import { useGamepadScope } from '../../hooks/useGamepadScope';
import { useSpatialNavigation } from '../../hooks/useSpatialNavigation';
import { PAGE_SCOPE_ID } from '../../constants/pageNavigation';
import { PageLayoutProps } from './PageLayout.types';
import { PageLayoutProvider } from './PageLayout.context';
import { getLayoutStyle } from './PageLayout.config';
import {
  PageLayoutHeader,
  PageLayoutCloseButton,
  PageLayoutBody,
  PageLayoutFooter,
} from './PageLayout.parts';
import styles from './PageLayout.module.css';

/** Mirrors --duration-fast, which times the exit in the stylesheet. */
const EXIT_MS = 200;

/**
 * PageLayout component - Modular layout system using Composition pattern
 *
 * @description
 * Layout component that provides consistent page structure across
 * the application. Implements multiple design patterns for flexibility and maintainability:
 *
 * **Layout Variants:**
 * - `windowed`: Standard windowed layout with container styling
 * - `fullscreen`: Full viewport coverage for immersive content
 * - `minimal`: Lightweight layout with minimal styling
 *
 * **Sizes** (compact, default, wide, full, custom) cap the window's width; see
 * PageLayout.config.ts. Below its cap a window fills the viewport minus a gutter.
 *
 * @example
 * ```tsx
 * // Standard windowed layout
 * <PageLayout title="About" size="default" variant="windowed">
 *   <p>Page content here</p>
 * </PageLayout>
 *
 * // Wide layout for content-heavy pages
 * <PageLayout title="Gallery" size="wide" variant="windowed">
 *   <ImageGallery />
 * </PageLayout>
 *
 * // Fullscreen layout
 * <PageLayout title="Game" variant="fullscreen" showCloseButton={false}>
 *   <GameComponent />
 * </PageLayout>
 *
 * // Custom dimensions
 * <PageLayout
 *   title="Dashboard"
 *   size="custom"
 *   customDimensions={{ width: '95%', maxWidth: '1600px' }}
 * >
 *   <Dashboard />
 * </PageLayout>
 * ```
 *
 * @param props - The component props
 * @returns JSX element representing the page layout
 *
 * @since 2.0.0 - Refactored to compound component pattern
 * @author Soros Febriano
 *
 * @see {@link PageLayoutHeader} - Title section compound component
 * @see {@link PageLayoutBody} - Content area compound component
 * @see {@link PageLayoutCloseButton} - Close button compound component
 * @see {@link PageLayoutFooter} - Footer section compound component
 * @see {@link PageLayoutProps} - Type definitions for props
 */

/**
 * PageLayout Root Component
 *
 * @description
 * The root component of the PageLayout compound component system.
 * Uses compound component pattern - children must be PageLayout sub-components
 * (PageLayout.Header, PageLayout.Body, etc.).
 */
const PageLayoutRoot: React.FC<PageLayoutProps> = ({
  title,
  children,
  size = 'default',
  variant = 'windowed',
  customDimensions,
  onClose,
}) => {
  const { navigateWithSound } = useNavigationSound();
  const [isExiting, setIsExiting] = useState(false);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  /**
   * Handles page close interaction
   */
  const handleClose = () => {
    setIsExiting(true);

    if (onClose) {
      onClose();
    } else {
      setTimeout(() => navigateWithSound('/', 'back'), EXIT_MS);
    }
  };

  /**
   * Controller navigation for the page, and Escape. Not gated on the viewport:
   * the provider already keeps the pad off phones, and a zoomed-in desktop
   * window is narrow too.
   *
   * Focus never leaves `dialogRef`, which is what makes this trapped — the
   * element is already `role="dialog" aria-modal="true"`, so the scope is only
   * making the input layer agree with what the markup has always claimed.
   */
  const { moveFocus } = useSpatialNavigation({ containerRef: dialogRef });

  /*
   * No auto-focus on mount. `moveFocus` treats "nothing in here holds focus"
   * as an entry rather than a move, so the first D-pad press lands somewhere
   * sensible — and a mouse user never has focus yanked out from under them.
   */
  useGamepadScope({
    id: PAGE_SCOPE_ID,
    isScreen: true,
    enabled: !isExiting,
    restoreFocusOnPop: true,
    handlers: {
      up: () => moveFocus('up'),
      down: () => moveFocus('down'),
      left: () => moveFocus('left'),
      right: () => moveFocus('right'),
      back: handleClose,
    },
  });

  const contextValue = {
    title,
    titleId,
    isExiting,
    handleClose,
    size,
    variant,
    customDimensions,
  };

  return (
    <PageLayoutProvider value={contextValue}>
      <div
        ref={dialogRef}
        className={`${styles.pageContainer} ${styles[`pageContainer--${variant}`] ?? ''}`}
        data-exiting={isExiting || undefined}
        style={getLayoutStyle(size, customDimensions)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {children}
      </div>
    </PageLayoutProvider>
  );
};

/**
 * PageLayout Compound Component
 *
 * @description
 * Main export with attached sub-components for compound component pattern.
 *
 * @example
 * ```tsx
 * <PageLayout title="About">
 *   <PageLayout.Header />
 *   <PageLayout.CloseButton />
 *   <PageLayout.Body>{content}</PageLayout.Body>
 *   <PageLayout.Footer><Actions /></PageLayout.Footer>
 * </PageLayout>
 * ```
 */
const PageLayout = Object.assign(PageLayoutRoot, {
  Header: PageLayoutHeader,
  CloseButton: PageLayoutCloseButton,
  Body: PageLayoutBody,
  Footer: PageLayoutFooter,
});

export default PageLayout;
