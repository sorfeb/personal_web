'use client';

import React from 'react';
import Button from '@/components/ui/Button';
import { AUDIO_FILES, SOUND_SETS } from '@/constants/sounds';
import styles from './SoundTab.module.css';

/** Every sound the site has, by console. Pressing one plays it. */
export default function SoundTab() {
  return (
    <div className={styles.sets}>
      {SOUND_SETS.map(({ console, sounds }) => (
        <section key={console}>
          <h3 className={styles.console}>{console}</h3>
          <ul className={styles.sounds}>
            {sounds.map((sound) => (
              <li key={sound}>
                <Button
                  variant="glass"
                  size="sm"
                  fullWidth
                  hoverSound={null}
                  clickSound={sound}
                  title={AUDIO_FILES[sound].split('/').pop()}
                >
                  {sound}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
