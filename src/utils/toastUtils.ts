import { ShowToastConfig, RingColor } from '../components/ToastNotification/types';
import { TOAST_ICONS } from '@/constants/toastConfig';

/**
 * Show an achievement unlock notification with crossfade animation
 *
 * @param title - Achievement title
 * @param subtitle - Achievement subtitle (e.g., "15G – Village of Adanti")
 * @param icon - Icon URL for the achievement badge (optional, defaults to favicon)
 * @param duration - Display duration in milliseconds (default: 5000ms for achievements)
 */
export function createAchievementToast(
  title: string,
  subtitle: string,
  icon?: string,
  duration = 5000,
): ShowToastConfig {
  return {
    type: 'achievement',
    badge: {
      primaryIcon: TOAST_ICONS.achievement,
      secondaryIcon: icon || '/favicon.svg',
      ringColor: 'success',
    },
    title,
    subtitle,
    duration,
    showProgressBar: true,
  };
}

/**
 * Show a system notification
 *
 * @param message - Notification message
 * @param status - Notification status (success, error, info, warning)
 * @param icon - Optional custom icon URL
 * @param duration - Display duration in milliseconds (default: 4000ms)
 */
export function createSystemToast(
  message: string,
  status: Extract<RingColor, 'success' | 'error' | 'info' | 'warning'> = 'info',
  icon?: string,
  duration = 4000,
): ShowToastConfig {
  return {
    type: 'system',
    badge: {
      primaryIcon: icon || TOAST_ICONS[status],
      secondaryIcon: '/favicon.svg',
      ringColor: status,
    },
    title: message,
    duration,
    showProgressBar: false,
  };
}
