import type { GamepadIntent } from '@/types/gamepad';
import { useEventListener } from './useEventListener';

const TEXT_FIELDS =
  'textarea, select, input:not([type=range], [type=checkbox], [type=radio], [type=button], [type=submit])';

const isTextField = (element: HTMLElement) =>
  element.isContentEditable || element.matches(TEXT_FIELDS);

/**
 * The keyboard's way into the input router: turns a key press into the intent a
 * controller would have sent. The only place that reads keys for navigation.
 *
 * It listens on `window`, last in line, and `preventDefault()` is how anything
 * nearer the key says "mine". Handled keys are prevented in turn, so the browser
 * does not act on them as well.
 *
 * @param dispatch - Sends the intent to the topmost scope; false when nothing took it.
 */
export const useKeyboardIntents = (dispatch: (intent: GamepadIntent) => boolean) => {
  useEventListener(typeof window === 'undefined' ? null : window, 'keydown', (event) => {
    if (event.defaultPrevented || event.isComposing || event.repeat) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'Escape') return;

    // Leaving the field comes before leaving the page, so a draft is not lost.
    const target = event.target as HTMLElement;
    if (isTextField(target)) target.blur();
    else if (dispatch('back')) event.preventDefault();
  });
};
