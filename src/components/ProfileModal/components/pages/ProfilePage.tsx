'use client';

import React, { memo } from 'react';
import Image from 'next/image';
import { useAudioManager } from '../../../../hooks/useAudioManager';
import { useAchievements } from '../../../../hooks/useAchievements';
import { ACHIEVEMENT_LIST } from '../../../../constants/achievements';
import { getGameBySlug } from '../../../../data/gamesList';
import { trpc } from '../../../../utils/trpc';
import type { ProfilePageProps } from '../../types';
import styles from './pages.module.css';

const ProfilePage = memo<ProfilePageProps>(
  ({ profile, avatars, isLoading, selectedAvatar, onAvatarSelect }) => {
    const { playSound } = useAudioManager();
    const { unlockedIds, localGamerscore } = useAchievements();
    const { data: lastPlayed } = trpc.games.lastPlayed.useQuery(undefined, {
      enabled: profile?.isGuest === false,
    });
    // Undefined too when the game has since left the shelves.
    const lastGame = lastPlayed ? getGameBySlug(lastPlayed.gameSlug) : undefined;

    if (!profile || !avatars) {
      return (
        <div className={styles.message} role="status">
          <p className={styles.messageTitle}>
            {isLoading ? 'Loading profile…' : 'Your profile could not be loaded.'}
          </p>
          {!isLoading && <p>Check your connection, then try again.</p>}
        </div>
      );
    }

    // Same rule as the profile card: guests earn in this browser, accounts on the server.
    const gamerscore = profile.isGuest ? localGamerscore : profile.gamerscore;
    const currentAvatar = selectedAvatar || profile.avatar;

    const handleAvatarClick = (avatarId: string) => {
      playSound('click');
      onAvatarSelect(avatarId);
    };

    return (
      <div className={styles.profilePageContainer}>
        <div className={styles.avatarGrid}>
          {avatars.map((avatar) => (
            // oxlint-disable-next-line personal-web/use-ui-button -- a picture, not button-shaped
            <button
              key={avatar.id}
              type="button"
              aria-pressed={currentAvatar === avatar.id}
              aria-label={`Gamer picture ${avatar.name}`}
              className={`${styles.avatarOption} ${
                currentAvatar === avatar.id ? styles.selected : ''
              }`}
              onClick={() => handleAvatarClick(avatar.id)}
              onMouseEnter={() => playSound('owawa')}
            >
              <Image
                src={avatar.path}
                alt=""
                width={64}
                height={64}
                className={styles.avatarImage}
              />
            </button>
          ))}
        </div>

        <div className={styles.previewPanel}>
          <div className={styles.profilePreview}>
            <div className={styles.previewAvatar}>
              <Image
                src={`/assets/avatars/${currentAvatar}`}
                alt="Selected Avatar"
                width={96}
                height={96}
                className={styles.previewImage}
                priority
              />
            </div>
            <div className={styles.profileInfo}>
              <h2 className={styles.profileName}>{profile.name}</h2>
              <div className={styles.statsRow}>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Gamerscore</span>
                  <span className={styles.statValue}>
                    {gamerscore.toLocaleString('en-US')}
                    <Image
                      src="/assets/icons/Gamerscore.gif"
                      alt="Gamerscore"
                      width={16}
                      height={16}
                      className={styles.gamerscoreIcon}
                    />
                  </span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Achievements</span>
                  <span className={styles.statValue}>
                    {unlockedIds.length} of {ACHIEVEMENT_LIST.length}
                  </span>
                </div>
                {lastPlayed && lastGame && (
                  <div className={styles.stat}>
                    <span className={styles.statLabel}>Last played</span>
                    <span className={`${styles.statValue} ${styles.lastPlayed}`}>
                      {lastGame.title}
                      <time className={styles.statLabel} dateTime={lastPlayed.playedAt}>
                        {new Date(lastPlayed.playedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </time>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

ProfilePage.displayName = 'ProfilePage';

export default ProfilePage;
