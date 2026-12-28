import React, { cloneElement, useId } from 'react';
import styles from './Tooltip.module.css';

interface TooltipProps {
  /** The one control it explains. */
  children: React.ReactElement<{ 'aria-describedby'?: string }>;
  /** Nothing to say, no tooltip. */
  content?: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

/**
 * A line of help beside a control, while it is hovered or focused.
 *
 * Always in the page and only hidden, so a screen reader can read it out with the
 * control it describes.
 */
const Tooltip: React.FC<TooltipProps> = ({ children, content, position = 'top' }) => {
  const id = useId();

  return (
    <span className={styles.container}>
      {content ? cloneElement(children, { 'aria-describedby': id }) : children}
      {content && (
        <span id={id} role="tooltip" className={`${styles.tooltip} ${styles[position]}`}>
          {content}
        </span>
      )}
    </span>
  );
};

export default Tooltip;
