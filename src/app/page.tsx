'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';

import styles from './Home.module.css';
import dashboardDataList from '../data/cardsList';
import XboxDashboard from '../components/XboxDashboard/XboxDashboard';
import DashboardPrompts from '../components/XboxDashboard/DashboardPrompts';
import ScrollingMenu from '../components/ScrollingMenu/ScrollingMenu';
import ProfileCard from '../components/ProfileCard/ProfileCard';
import VolumeControl from '../components/VolumeControl/VolumeControl';
import { WMPGuideButton } from '../components/WMPPlayer/WMPGuideButton';
import { useAchievements } from '../hooks/useAchievements';
import { trpc } from '../utils/trpc';

// Most visits never open the Guide, so its code waits for the first click.
const loadProfileModal = () => import('../components/ProfileModal/ProfileModal');
const ProfileModal = dynamic(loadProfileModal, { ssr: false });

const bladeKeys = Object.keys(dashboardDataList);
const menuItems = bladeKeys.map((key) => key.charAt(0).toUpperCase() + key.slice(1));

export default function Home() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isProfileModalOpen, setProfileModalOpen] = useState(false);
  // Stays true after closing, so the modal can play its exit.
  const [hasOpenedProfile, setHasOpenedProfile] = useState(false);
  const { recordProgress } = useAchievements();
  const utils = trpc.useUtils();

  // Hovering or touching the profile card is warning enough to have the Guide ready.
  const prepareProfileModal = () => {
    void loadProfileModal();
    // The list ships with the server, so once is enough.
    void utils.user.getAvailableAvatars.prefetch(undefined, { staleTime: Infinity });
  };

  const handleSelectionChange = (index: number) => {
    // Record both the blade being left and the one entered — the initial
    // blade never fires a selection change of its own.
    const previousKey = bladeKeys[activeIndex];
    const nextKey = bladeKeys[index];
    if (previousKey) recordProgress('bladesCycled', previousKey);
    if (nextKey) recordProgress('bladesCycled', nextKey);
    setActiveIndex(index);
  };

  const handleOpenProfileModal = () => {
    setHasOpenedProfile(true);
    setProfileModalOpen(true);
  };

  return (
    <>
      <div className={styles.screen}>
        <div className={styles.blades}>
          <ScrollingMenu
            items={menuItems}
            onSelectionChange={handleSelectionChange}
            disabled={isProfileModalOpen}
          />
        </div>

        <div className={styles.profile} onPointerEnter={prepareProfileModal}>
          <WMPGuideButton />
          <ProfileCard onClick={handleOpenProfileModal} />
        </div>

        <main className={styles.stack}>
          <XboxDashboard activeIndex={activeIndex} data={dashboardDataList} />
        </main>

        <div className={styles.prompts}>
          <DashboardPrompts />
        </div>

        <footer className={styles.volume}>
          <VolumeControl />
        </footer>
      </div>

      {hasOpenedProfile && (
        <ProfileModal isOpen={isProfileModalOpen} onClose={() => setProfileModalOpen(false)} />
      )}
    </>
  );
}
