'use client';

import React from 'react';
import { useMountEffect } from '@/hooks';
import { useAchievements } from '../../hooks/useAchievements';
import GamerCard from '../../components/GamerCard';

const CardPage: React.FC = () => {
  const { unlock } = useAchievements();

  // The shortcut is coming straight here, from the bracelet or a link, and not through
  // the dashboard. The navigation entry keeps the address the browser first loaded.
  useMountEffect(() => {
    const [entry] = performance.getEntriesByType('navigation');
    if (entry && new URL(entry.name).pathname === '/card') unlock('headhunter');
  });

  return <GamerCard />;
};

export default CardPage;
