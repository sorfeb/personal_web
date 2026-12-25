import React from 'react';

/** A wastebasket in the two-tone, lit-from-above style of the dashboard's own icons. */
const BinIcon = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <path
      d="M7.5 3.5V2.6A1.1 1.1 0 0 1 8.6 1.5h2.8a1.1 1.1 0 0 1 1.1 1.1v.9"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path d="M3 3.5h14a1 1 0 0 1 1 1V6H2V4.5a1 1 0 0 1 1-1Z" fill="currentColor" />
    <path
      d="M3.5 7.25h13l-.95 9.9a1.5 1.5 0 0 1-1.5 1.35h-8.1a1.5 1.5 0 0 1-1.5-1.35Z"
      fill="currentColor"
      opacity="0.55"
    />
    <path d="M3.5 7.25h13l-.34 3.5C12.6 10.3 8 11 4.1 13.4Z" fill="currentColor" opacity="0.65" />
  </svg>
);

export default BinIcon;
