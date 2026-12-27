'use client';

import React from 'react';
import Button from '../ui/Button/Button';
import { useGamepadContext } from '../../context/GamepadContext';
import { getFrontCard } from '../../constants/dashboardNavigation';
import styles from './DashboardPrompts.module.css';

/**
 * What the controller's buttons do here, along the bottom as the 2008 dashboard had
 * it. It is also how a visitor learns there are buttons, so it shows without a
 * controller too, and can be clicked.
 */
const DashboardPrompts: React.FC = () => {
  const { pressIntent } = useGamepadContext();

  return (
    <div role="group" aria-label="Button prompts" className={styles.prompts}>
      {/* Not `confirm`, which presses whatever has focus: here, this button. */}
      <Button variant="ghost" size="sm" badge="A" onClick={() => getFrontCard()?.click()}>
        Select
      </Button>
      {/* The music button brings its own sound. */}
      <Button
        variant="ghost"
        size="sm"
        badge="X"
        clickSound={null}
        onClick={() => pressIntent('action')}
      >
        Music
      </Button>
    </div>
  );
};

export default DashboardPrompts;
