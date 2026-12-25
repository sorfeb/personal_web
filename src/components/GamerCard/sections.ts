import type { IconName } from '@/components/ui/Icon';

export type SectionId = 'profile' | 'experience' | 'work' | 'skills' | 'about' | 'contact';

/** DOM ids used as scroll targets on mobile. */
export const sectionDomId = (id: SectionId) => `gc-${id}`;

export const SECTION_DOM_IDS: readonly string[] = [
  'gc-profile',
  'gc-experience',
  'gc-work',
  'gc-skills',
  'gc-about',
  'gc-contact',
];

export interface MenuItem {
  kind: 'section' | 'action';
  id: SectionId | 'save-contact' | 'dashboard';
  label: string;
}

/** Desktop left-column menu, mirroring the blades-era Profile screen. */
export const MENU_ITEMS: MenuItem[] = [
  { kind: 'section', id: 'experience', label: 'View Experience' },
  { kind: 'section', id: 'work', label: 'Selected Work' },
  { kind: 'section', id: 'skills', label: 'Skills & Certs' },
  { kind: 'section', id: 'about', label: 'About Me' },
  { kind: 'section', id: 'contact', label: 'Contact' },
  { kind: 'action', id: 'save-contact', label: 'Save Contact' },
  { kind: 'action', id: 'dashboard', label: 'Enter Dashboard' },
];

export interface TabItem {
  id: SectionId;
  label: string;
  icon: IconName;
}

/** Mobile bottom tab bar. */
export const TAB_ITEMS: TabItem[] = [
  { id: 'profile', label: 'Profile', icon: 'user' },
  { id: 'experience', label: 'Experience', icon: 'trophy' },
  { id: 'work', label: 'Work', icon: 'folder' },
  { id: 'skills', label: 'Skills', icon: 'wrench' },
  { id: 'about', label: 'About', icon: 'star' },
  { id: 'contact', label: 'Contact', icon: 'mail' },
];
