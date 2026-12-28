// ============================================
// PROFILE MODAL TYPES
// ============================================

import type { ReactNode, Ref, RefObject } from 'react';

// ============================================
// BLADE NAVIGATION TYPES
// ============================================

/** External header configuration (outside the modal) */
export interface BladeExternalHeader {
  /** Main title displayed in the header */
  title: string;
  /** Optional icon (from ui/Icon) */
  icon?: ReactNode;
  /** Optional icon image path (for static images) */
  iconSrc?: string;
  /** Whether to show the clock */
  showClock?: boolean;
}

/** A button prompt. The controller's button and a click on the prompt do the same. */
export interface BladeExternalFooterAction {
  /** Unique key for the action */
  key: string;
  label: string;
  /** Never A: it presses whatever has the focus, so it cannot stand for one action. */
  badge: 'B' | 'X' | 'Y';
  onPress: () => void;
  disabled?: boolean;
  tooltip?: string;
}

/** External footer configuration (outside the modal) */
export interface BladeExternalFooter {
  /** Array of action buttons to display */
  actions: BladeExternalFooterAction[];
}

/** Represents a single page/blade in the navigation */
export interface BladePage {
  /** Unique identifier for the page */
  id: string;
  /** Display label shown on the tab */
  label: string;
  /** The label is a visitor's name, so it is the one cut short when tabs do not fit */
  isLabelPersonal?: boolean;
  /** React content to render when this page is active */
  content: ReactNode;
  /** Optional external header configuration (outside modal) */
  externalHeader?: BladeExternalHeader;
  /** Optional external footer configuration (outside modal) */
  externalFooter?: BladeExternalFooter;
}

export interface BladeNavigationHandle {
  /** Open the page this many blades to the right, or to the left when negative. */
  step: (delta: number) => void;
}

/** Props for the BladeNavigation component */
export interface BladeNavigationProps {
  ref?: Ref<BladeNavigationHandle>;
  /** Ordered array of pages - position determines left/right placement */
  pages: BladePage[];
  /** ID of the open page */
  activePageId: string;
  /** Called when a blade is chosen */
  onPageChange: (pageId: string) => void;
  /** The window holding the open page. Takes focus when a page opens. */
  panelRef: RefObject<HTMLElement | null>;
}

/** Props for individual blade tabs */
export interface BladeTabProps {
  /** The page data for this tab */
  page: BladePage;
  /** Where this page sits relative to the open one */
  side: 'left' | 'right' | 'current';
  /** Position in its stack (0 = closest to the window) */
  depth: number;
  /** Click handler */
  onClick: () => void;
}

// ============================================
// PROFILE MODAL TYPES
// ============================================

// ============================================
// BLADE PAGE CONTENT TYPES
// ============================================

/** User profile data */
export interface ProfileData {
  name: string;
  avatar: string;
  gamerscore: number;
  isGuest: boolean;
}

/** Avatar option data */
export interface Avatar {
  id: string;
  name: string;
  path: string;
}

/** Props for the ProfilePage component */
export interface ProfilePageProps {
  /** Missing until the API answers, and for good when it fails */
  profile?: ProfileData;
  avatars?: Avatar[];
  /** A request is in flight, so missing data is late rather than lost */
  isLoading: boolean;
  selectedAvatar: string | null;
  onAvatarSelect: (avatarId: string) => void;
}
