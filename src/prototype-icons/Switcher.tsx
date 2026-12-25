'use client';

/** PROTOTYPE, throwaway. Flips the icon style and keeps it in the address (?icons=). */
import React from 'react';
import styles from './icons.module.css';

const NAMES = { lucide: 'Today', xbox: 'Xbox', wiiu: 'Wii U', xp: 'Windows XP' };

export default function Switcher() {
  const pick = (value: string) => {
    document.documentElement.dataset.icons = value;
    sessionStorage.setItem('icons', value);
    const url = new URL(window.location.href);
    url.searchParams.set('icons', value);
    window.history.replaceState(window.history.state, '', url);
  };
  return (
    <div className={styles.bar} data-prototype-bar>
      {Object.entries(NAMES).map(([value, label]) => (
        // oxlint-disable-next-line personal-web/use-ui-button -- throwaway prototype control
        <button key={value} type="button" value={value} onClick={() => pick(value)}>
          {label}
        </button>
      ))}
    </div>
  );
}
