'use client';

import React, { ReactNode } from 'react';
import Button from '../ui/Button/Button';
import { usePageLayout } from './PageLayout.context';
import { WindowContainer } from './WindowContainer';
import { LayoutSize, LayoutDimensions } from './PageLayout.types';
import styles from './PageLayout.module.css';

/**
 * PageLayout.Header - Header container compound component
 *
 * @description
 * Renders the header container that groups title and close button.
 * By default, renders the title and close button. Can accept custom children
 * to completely override the header content.
 *
 * @example
 * ```tsx
 * // Default usage - renders title and close button
 * <PageLayout.Header />
 *
 * // Custom header content
 * <PageLayout.Header>
 *   <h1>🎮 Custom Title</h1>
 *   <CustomCloseButton />
 * </PageLayout.Header>
 * ```
 *
 * @since 2.0.0
 * @since 2.1.0 - Refactored to container pattern
 */
interface PageLayoutHeaderProps {
  /** Optional custom content to render instead of default header */
  children?: ReactNode;
  /** Additional CSS class names */
  className?: string;
}

export function PageLayoutHeader({ children, className = '' }: Readonly<PageLayoutHeaderProps>) {
  const { title, titleId, variant, handleClose } = usePageLayout();

  return (
    <header className={`${styles.headerContainer} ${className}`}>
      {children ?? (
        <>
          <div className={styles.titleContainer}>
            <h1 id={titleId} className={styles.title}>
              {title}
            </h1>
          </div>
          {variant !== 'open' && (
            <div className={styles.closeButtonWrapper}>
              <button
                className={styles.closeButton}
                onClick={handleClose}
                aria-label="Close page"
                type="button"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  width="30"
                  height="30"
                  className={styles.closeIcon}
                  aria-hidden="true"
                >
                  <path
                    d="M6 6L18 18M6 18L18 6"
                    stroke="white"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          )}
        </>
      )}
    </header>
  );
}
PageLayoutHeader.displayName = 'PageLayout.Header';

/**
 * PageLayout.CloseButton - Close button compound component
 *
 * @description
 * Renders the close button that triggers navigation back or custom onClose.
 * Includes proper accessibility attributes (aria-label).
 *
 * @example
 * ```tsx
 * // Default usage
 * <PageLayout.CloseButton />
 *
 * // Custom icon
 * <PageLayout.CloseButton>
 *   <CustomCloseIcon />
 * </PageLayout.CloseButton>
 * ```
 *
 * @since 2.0.0
 */
interface PageLayoutCloseButtonProps {
  /** Optional custom content (icon) to render */
  children?: ReactNode;
  /** Additional CSS class names */
  className?: string;
  /** Accessible label for screen readers */
  'aria-label'?: string;
}

export function PageLayoutCloseButton({
  children,
  className = '',
  'aria-label': ariaLabel = 'Close page',
}: Readonly<PageLayoutCloseButtonProps>) {
  const { handleClose } = usePageLayout();

  return (
    <div className={`${styles.closeButtonWrapper} ${className}`}>
      <button
        className={styles.closeButton}
        onClick={handleClose}
        aria-label={ariaLabel}
        type="button"
      >
        {children ?? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="30"
            height="30"
            className={styles.closeIcon}
            aria-hidden="true"
          >
            <path
              d="M6 6L18 18M6 18L18 6"
              stroke="white"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
PageLayoutCloseButton.displayName = 'PageLayout.CloseButton';

/**
 * PageLayout.Body - Main content area compound component
 *
 * @description
 * Renders the main content area with appropriate variant-specific styling.
 * Wraps content in WindowContainer for windowed variant, or a plain div for others.
 *
 * @example
 * ```tsx
 * <PageLayout.Body>
 *   <YourContent />
 * </PageLayout.Body>
 *
 * // With custom size override
 * <PageLayout.Body size="wide">
 *   <Gallery />
 * </PageLayout.Body>
 * ```
 *
 * @since 2.0.0
 */
interface PageLayoutBodyProps {
  /** Content to render in the body */
  children: ReactNode;
  /** Override size from context */
  size?: LayoutSize;
  /** Override custom dimensions from context */
  customDimensions?: LayoutDimensions;
  /** Additional CSS class names */
  className?: string;
}

export function PageLayoutBody({
  children,
  size: sizeProp,
  customDimensions: customDimensionsProp,
  className = '',
}: Readonly<PageLayoutBodyProps>) {
  const { size: contextSize, variant, customDimensions: contextDimensions } = usePageLayout();

  const size = sizeProp ?? contextSize;
  const customDimensions = customDimensionsProp ?? contextDimensions;

  switch (variant) {
    case 'windowed':
      return (
        <WindowContainer
          size={size}
          customDimensions={customDimensions}
          className={`${styles.windowReflection} ${className}`}
        >
          {children}
        </WindowContainer>
      );

    case 'open':
      return (
        <WindowContainer size={size} customDimensions={customDimensions} className={className}>
          {children}
        </WindowContainer>
      );

    case 'fullscreen':
      return <div className={`${styles.fullscreenContent} ${className}`}>{children}</div>;

    case 'minimal':
      return <div className={`${styles.minimalContent} ${className}`}>{children}</div>;

    default:
      return <div className={className}>{children}</div>;
  }
}
PageLayoutBody.displayName = 'PageLayout.Body';

/**
 * PageLayout.Footer - Footer section compound component
 *
 * @description
 * Optional footer section for action buttons, links, or additional content.
 *
 * @example
 * ```tsx
 * <PageLayout.Footer>
 *   <button>Save</button>
 *   <button>Cancel</button>
 * </PageLayout.Footer>
 * ```
 *
 * @since 2.0.0
 */
interface PageLayoutFooterProps {
  /** Footer content */
  children: ReactNode;
  /** Additional CSS class names */
  className?: string;
}

export function PageLayoutFooter({ children, className = '' }: Readonly<PageLayoutFooterProps>) {
  return <div className={`${styles.footer} ${className}`}>{children}</div>;
}
PageLayoutFooter.displayName = 'PageLayout.Footer';

interface PageLayoutPromptsProps {
  /** The page's own prompts, as `Button`s with a `badge`. Back is always there. */
  children?: ReactNode;
  /** For a page with a step of its own to go back from. Otherwise Back leaves the page. */
  onBack?: () => void;
}

/** What the controller's buttons do on an `open` page, along the bottom as on the home screen. */
export function PageLayoutPrompts({ children, onBack }: Readonly<PageLayoutPromptsProps>) {
  const { handleClose } = usePageLayout();

  return (
    <div role="group" aria-label="Button prompts" className={styles.prompts}>
      {children}
      {/* Leaving brings its own sound. */}
      <Button variant="ghost" size="sm" badge="B" clickSound={null} onClick={onBack ?? handleClose}>
        Back
      </Button>
    </div>
  );
}
PageLayoutPrompts.displayName = 'PageLayout.Prompts';
