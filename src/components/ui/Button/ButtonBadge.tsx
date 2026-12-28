import React from 'react';
import styles from './Button.module.css';

/** The controller's face buttons: A green, B red, X blue, Y yellow. */
export type BadgeLabel = 'A' | 'B' | 'X' | 'Y';

interface ButtonBadgeProps {
  button: BadgeLabel;
  size?: 'sm' | 'md';
}

/**
 * The glossy controller button beside a prompt. `Button` draws it through its `badge`
 * prop; use this one only where there is nothing to click. Always decorative.
 */
const ButtonBadge: React.FC<ButtonBadgeProps> = ({ button, size = 'md' }) => (
  <span
    className={[styles.badge, styles[`badge${button}`], size === 'sm' && styles.badgeSmall]
      .filter(Boolean)
      .join(' ')}
    aria-hidden
  >
    <span className={styles.badgeLetter}>{button}</span>
  </span>
);

export default ButtonBadge;
