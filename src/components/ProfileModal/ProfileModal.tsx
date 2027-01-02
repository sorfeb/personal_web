'use client';

import React, { useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, MotionConfig, useIsPresent } from 'framer-motion';
import Image from 'next/image';
import { authClient } from '../../lib/auth-client';
import Icon from '@/components/ui/Icon';
import { useAudioManager } from '../../hooks/useAudioManager';
import { useAchievements } from '../../hooks/useAchievements';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useMotionReduced } from '../../hooks/useMotionReduced';
import { useIsMounted } from '@/hooks';
import { useSpatialScope } from '../../hooks/useSpatialScope';
import { useGamepadContext } from '../../context/GamepadContext';
import { trpc } from '../../utils/trpc';
import Button from '../ui/Button/Button';
import Tooltip from '../ui/Tooltip/Tooltip';
import { Clock } from '../ui/Clock/Clock';
import { useToast, createSystemToast } from '../ToastNotification';
import {
  BladeNavigation,
  ModalFocus,
  SettingsPage,
  AchievementsPage,
  ProfilePage,
  ThemePage,
} from './components';
import type { ThemePageRef } from './components/pages';
import type { BladeNavigationHandle, BladePage, BladeExternalFooterAction } from './types';
import styles from './ProfileModal.module.css';

interface GuideProps {
  onClose: () => void;
}

const PROMPT_INTENTS = { B: 'back', X: 'action', Y: 'alt' } as const;

const INNER_KEYS = new Set([' ', 'PageUp', 'PageDown', 'Home', 'End']);

/** The open Guide. Mounted per visit, so every visit starts on the profile page. */
const Guide: React.FC<GuideProps> = ({ onClose }) => {
  // False from the moment it is closed until its exit animation ends.
  const isOpen = useIsPresent();
  const { data: session } = authClient.useSession();
  const { playSound } = useAudioManager();
  const { showToast } = useToast();
  const { unlock } = useAchievements();
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
  const [activePageId, setActivePageId] = useState<string>('profile');

  // Ref for ThemePage imperative handle
  const themePageRef = useRef<ThemePageRef>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const bladesRef = useRef<BladeNavigationHandle>(null);
  const { pressIntent } = useGamepadContext();

  const reduceMotion = useMotionReduced();
  const fadeFrom = (offset: { x?: number; y?: number; scale?: number }) =>
    reduceMotion ? { opacity: 0 } : { opacity: 0, ...offset };

  const utils = trpc.useUtils();

  const handleClose = useCallback(() => {
    playSound('back');
    onClose();
  }, [playSound, onClose]);

  useBodyScrollLock(isOpen, handleClose);

  const profileQuery = trpc.user.getProfile.useQuery();
  const avatarsQuery = trpc.user.getAvailableAvatars.useQuery(undefined, { staleTime: Infinity });
  const profile = profileQuery.data;
  const avatars = avatarsQuery.data;
  const isLoadingProfile = profileQuery.isFetching || avatarsQuery.isFetching;

  const retryProfile = () => {
    playSound('navigation');
    if (!profile) void profileQuery.refetch();
    if (!avatars) void avatarsQuery.refetch();
  };

  const updateProfileMutation = trpc.user.updateProfile.useMutation({
    onSuccess: () => {
      void utils.user.getProfile.invalidate();
      unlock('new-you');
      playSound('navigation');
      onClose();
    },
    onError: () => {
      showToast(createSystemToast('Your picture could not be saved', 'error'));
    },
  });

  const handleAvatarSelect = useCallback((avatarId: string) => {
    setSelectedAvatar(avatarId);
  }, []);

  const handleSave = () => {
    if (selectedAvatar && profile && !profile.isGuest) {
      updateProfileMutation.mutate({ avatar: selectedAvatar });
    }
  };

  const handleSignIn = async () => {
    playSound('navigation');
    await authClient.signIn.social({ provider: 'github', callbackURL: '/' });
  };

  const handleLogout = async () => {
    if (!session?.user) return;
    await authClient.signOut();
    // Everything fetched so far was answered for the account that just left.
    void utils.invalidate();
    playSound('back');
    onClose();
  };

  // Shared save action for profile-related pages
  const saveAction: BladeExternalFooterAction = {
    key: 'save',
    label: 'Save',
    badge: 'Y',
    onPress: handleSave,
    disabled: !selectedAvatar,
    tooltip: 'Save changes',
  };

  // Shared sign-in action (for guests)
  const signInAction: BladeExternalFooterAction = {
    key: 'signIn',
    label: 'Sign in',
    badge: 'Y',
    onPress: () => void handleSignIn(),
    tooltip: 'Sign in with GitHub',
  };

  // Shared logout action (for authenticated users)
  const logoutAction: BladeExternalFooterAction = {
    key: 'logout',
    label: 'Log out',
    badge: 'X',
    onPress: () => void handleLogout(),
    tooltip: 'Log out of your account',
  };

  // Back action for navigation
  const backAction: BladeExternalFooterAction = {
    key: 'back',
    label: 'Back',
    badge: 'B',
    onPress: handleClose,
    tooltip: 'Close menu',
  };

  // Shown while the profile is missing
  const retryAction: BladeExternalFooterAction = {
    key: 'retry',
    label: 'Try again',
    badge: 'Y',
    onPress: retryProfile,
    disabled: isLoadingProfile,
  };

  const getProfileActions = () => {
    if (!profile || !avatars) return [retryAction, backAction];
    return profile.isGuest ? [signInAction, backAction] : [saveAction, logoutAction, backAction];
  };

  // Order: Settings -> Achievements -> Profile (center) -> Theme
  const bladePages: BladePage[] = [
    {
      id: 'settings',
      label: 'Settings',
      content: <SettingsPage />,
      externalHeader: {
        title: 'System Settings',
        icon: <Icon name="settings" size={26} />,
        showClock: true,
      },
      externalFooter: {
        actions: [backAction],
      },
    },
    {
      id: 'achievements',
      label: 'Achievements',
      content: <AchievementsPage />,
      externalHeader: {
        title: 'Achievements',
        iconSrc: '/assets/icons/toast/trophy.png',
        showClock: true,
      },
      externalFooter: {
        actions: [backAction],
      },
    },
    {
      id: 'profile',
      label: profile?.name ?? 'Profile',
      isLabelPersonal: true,
      content: (
        <ProfilePage
          profile={profile}
          avatars={avatars}
          isLoading={isLoadingProfile}
          selectedAvatar={selectedAvatar}
          onAvatarSelect={handleAvatarSelect}
        />
      ),
      externalHeader: {
        title: profile && avatars ? 'Change Gamer Picture' : 'Profile',
        iconSrc: '/assets/avatars/guest_gamerpic.svg',
        showClock: true,
      },
      externalFooter: {
        actions: getProfileActions(),
      },
    },
    {
      id: 'theme',
      label: 'Theme',
      content: <ThemePage ref={themePageRef} />,
      externalHeader: {
        title: 'Customize Theme',
        icon: <Icon name="palette" size={26} />,
        showClock: true,
      },
      externalFooter: {
        actions: [
          {
            key: 'apply',
            label: 'Apply',
            badge: 'Y',
            tooltip: 'Apply theme changes',
            onPress: () => {
              // Missing while the page slides in, when nothing can have changed yet.
              const page = themePageRef.current;
              const wasDirty = page?.isDirty ?? false;
              page?.apply();
              playSound('navigation');

              if (wasDirty) {
                unlock('fresh-coat');
                showToast(createSystemToast('Theme settings applied', 'success'));
              } else {
                showToast(createSystemToast('No changes to apply', 'info'));
              }
            },
          },
          backAction,
        ],
      },
    },
  ];

  // Derive active page's external header/footer from current state
  const activePage = bladePages.find((p) => p.id === activePageId);
  const activeExternalHeader = activePage?.externalHeader || null;
  const prompts = activePage?.externalFooter?.actions ?? [];

  const pressPrompt = (badge: BladeExternalFooterAction['badge']) => () => {
    const prompt = prompts.find((action) => action.badge === badge);
    if (!prompt || prompt.disabled) return false;
    prompt.onPress();
  };

  /**
   * Pushed above the dashboard's, which silences the blades and cards behind the
   * Guide. `ModalFocus` hands the focus back, so this scope does not.
   */
  useSpatialScope({
    id: 'profile-modal',
    containerRef: backdropRef,
    enabled: isOpen,
    handlers: {
      back: handleClose,
      action: pressPrompt('X'),
      alt: pressPrompt('Y'),
      pageLeft: () => bladesRef.current?.step(-1),
      pageRight: () => bladesRef.current?.step(1),
    },
  });

  return (
    // Clicking outside is a pointer shortcut; Back and Escape do the same job.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <motion.div
      ref={backdropRef}
      className={styles.backdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
      onKeyDown={(e) => {
        // The scroll lock cancels these document-wide, but in here Space has to press
        // the focused button and the rest have to scroll the achievements list.
        if (INNER_KEYS.has(e.key)) e.stopPropagation();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {isOpen && <ModalFocus dialogRef={backdropRef} initialFocusRef={panelRef} />}

      {/* Dynamic External Header */}
      <div className={styles.externalHeader}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeExternalHeader?.title || 'default'}
            className={styles.headerLeft}
            initial={fadeFrom({ x: -20 })}
            animate={{ opacity: 1, x: 0 }}
            exit={fadeFrom({ x: 20 })}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {activeExternalHeader?.iconSrc ? (
              <Image
                src={activeExternalHeader.iconSrc}
                alt=""
                width={24}
                height={24}
                className={styles.headerImageIcon}
              />
            ) : activeExternalHeader?.icon ? (
              <span className={styles.headerIconWrapper}>{activeExternalHeader.icon}</span>
            ) : null}
            <h1 id="modal-title" className={styles.title}>
              {activeExternalHeader?.title || 'Xbox Dashboard'}
            </h1>
          </motion.div>
        </AnimatePresence>
        {activeExternalHeader?.showClock !== false && <Clock className={styles.time} />}
      </div>

      <motion.div
        className={styles.bladeWrapper}
        initial={fadeFrom({ scale: 0.8, y: 50 })}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={fadeFrom({ scale: 0.8, y: 50 })}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        <BladeNavigation
          ref={bladesRef}
          pages={bladePages}
          activePageId={activePageId}
          onPageChange={setActivePageId}
          panelRef={panelRef}
        />
      </motion.div>

      {/* Keyed per action, not per page: Back stays the same element when the page
          or its data changes, so it keeps the focus. */}
      <div className={styles.externalFooter}>
        <div role="group" aria-label="Button prompts" className={styles.footerActions}>
          {prompts.map(({ key, label, badge, disabled, tooltip }) => (
            <motion.div
              key={key}
              initial={fadeFrom({ y: 10 })}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            >
              <Tooltip content={tooltip}>
                <Button
                  variant="chrome"
                  size="sm"
                  badge={badge}
                  className={styles.prompt}
                  disabled={disabled}
                  // Each action brings its own sound.
                  clickSound={null}
                  onClick={() => pressIntent(PROMPT_INTENTS[badge])}
                >
                  {label}
                </Button>
              </Tooltip>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose }) => {
  const mounted = useIsMounted();
  if (!mounted) return null;

  return createPortal(
    // The choice can change while the Guide is open, and framer-motion fixes its own
    // setting per element at mount. So the frame decides for itself (`fadeFrom`, and
    // the variants in BladeNavigation); what is inside it gets a MotionProvider.
    <MotionConfig reducedMotion="never">
      <AnimatePresence>{isOpen && <Guide onClose={onClose} />}</AnimatePresence>
    </MotionConfig>,
    document.body,
  );
};

export default ProfileModal;
