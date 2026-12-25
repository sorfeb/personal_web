import React, { useId } from 'react';
import { ICONS, type IconName } from './icons';
import styles from './Icon.module.css';

interface IconProps {
  name: IconName;
  /** Pixels. 20 to 24 suits an icon beside a line of text. */
  size?: number;
  /** `dark` is for the silver rows, where silver would vanish. */
  tone?: 'silver' | 'dark';
  className?: string;
}

/** How far each copy behind the face is moved. Together they read as one thick edge. */
const EDGE = [1.5, 1.1, 0.7, 0.35];

/**
 * An icon from the site's own set. Always decorative: the text beside it, or the `aria-label` of
 * the button around it, says what it means.
 */
const Icon = ({ name, size = 22, tone = 'silver', className }: IconProps) => {
  const id = useId();
  const { shape, detail, lines, lineWidth, tilt = 0 } = ICONS[name];

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={[styles.icon, tone === 'dark' && styles.dark, className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <defs>
        {/* The hard step half way down is the gloss line. */}
        <linearGradient id={`${id}face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--icon-light)" />
          <stop offset="0.48" stopColor="var(--icon-gloss-end)" />
          <stop offset="0.5" stopColor="var(--icon-shade)" />
          <stop offset="1" stopColor="var(--icon-bounce)" />
        </linearGradient>
        <clipPath id={`${id}shape`}>
          <path d={shape} clipRule="evenodd" />
        </clipPath>
      </defs>
      <g transform={`rotate(${tilt} 12 12) translate(0.7 0.3) scale(0.93)`} fillRule="evenodd">
        {EDGE.map((offset) => (
          <path
            key={offset}
            d={shape}
            transform={`translate(${offset * 0.55} ${offset})`}
            fill="var(--icon-edge)"
          />
        ))}
        <path d={shape} fill={`url(#${id}face)`} />
        <g clipPath={`url(#${id}shape)`}>
          {detail && <path d={detail} fill="var(--icon-mark)" />}
          {lines && (
            <path d={lines} fill="none" stroke="var(--icon-mark)" strokeWidth={lineWidth} />
          )}
        </g>
      </g>
    </svg>
  );
};

export default Icon;
