'use client';

import React, { memo, useState } from 'react';
import { useAudioManager } from '../../../../hooks/useAudioManager';
import { useAchievements } from '../../../../hooks/useAchievements';
import { useCRTFilter } from '../../../../context/CRTFilterContext';
import { chooseMotion, getMotionChoice, type MotionChoice } from '../../../../lib/motion';
import Button from '../../../ui/Button/Button';
import Toggle from '../../../ui/Toggle/Toggle';
import VolumeControl from '../../../VolumeControl/VolumeControl';
import styles from './pages.module.css';

const MOTION_CHOICES: { value: MotionChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'full', label: 'Full' },
  { value: 'reduced', label: 'Reduced' },
];

interface SettingRowProps {
  title: string;
  description: string;
  /** The control that changes it. A row without one does not belong here. */
  children: React.ReactNode;
}

const SettingRow: React.FC<SettingRowProps> = ({ title, description, children }) => {
  const { playSound } = useAudioManager();

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- hover sound only
    <li className={styles.settingRow} onMouseEnter={() => playSound('owawa')}>
      <span className={styles.settingText}>
        <span className={styles.settingTitle}>{title}</span>
        <span className={styles.settingDescription}>{description}</span>
      </span>
      {children}
    </li>
  );
};

const SettingsPage = memo(() => {
  const { isEnabled, toggleCRTFilter } = useCRTFilter();
  const { unlock } = useAchievements();
  const [motion, setMotion] = useState(getMotionChoice);

  const handleCRTToggle = () => {
    toggleCRTFilter();
    unlock('scanline-purist');
  };

  const handleMotionChoice = (choice: MotionChoice) => {
    chooseMotion(choice);
    setMotion(choice);
  };

  return (
    <ul className={styles.settingList}>
      <SettingRow title="Volume" description="Menu sounds, music and games.">
        <VolumeControl inList />
      </SettingRow>
      <SettingRow title="CRT Filter" description="Scanlines and flicker, like an old television.">
        <Toggle enabled={isEnabled} onChange={handleCRTToggle} ariaLabel="Toggle CRT filter" />
      </SettingRow>
      <SettingRow title="Motion" description="Reduced keeps the fades and stops the movement.">
        <div role="group" aria-label="Motion" className={styles.choices}>
          {MOTION_CHOICES.map(({ value, label }) => (
            <Button
              key={value}
              variant="chrome"
              size="sm"
              active={motion === value}
              aria-pressed={motion === value}
              className={styles.choice}
              onClick={() => handleMotionChoice(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </SettingRow>
    </ul>
  );
});

SettingsPage.displayName = 'SettingsPage';

export default SettingsPage;
