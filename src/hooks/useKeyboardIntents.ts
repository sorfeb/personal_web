import { useRef } from 'react';
import { GAMEPAD_TIMING } from '@/constants/gamepadMap';
import { REPEATABLE_INTENTS, type GamepadIntent } from '@/types/gamepad';
import { useEventListener } from './useEventListener';

const KEY_INTENTS: Readonly<Record<string, GamepadIntent>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'confirm',
  Escape: 'back',
};

const TEXT_FIELDS =
  'textarea, select, input:not([type=range], [type=checkbox], [type=radio], [type=button], [type=submit])';

/** Controls that change their own value with the arrow keys. */
const ARROW_CONTROLS = 'input[type=range], input[type=radio], [role=slider], audio, video';

/** What the browser already activates on Enter. A selected tab has nothing left to activate. */
const ENTER_CONTROLS = 'a[href], button:not([role=tab]), input, summary, audio, video';

const isTextField = (element: HTMLElement) =>
  element.isContentEditable || element.matches(TEXT_FIELDS);

/** Whether the focused control has its own use for the key. */
const belongsToTarget = (target: HTMLElement, intent: GamepadIntent) => {
  if (isTextField(target)) return true;
  if (intent === 'confirm') return target.matches(ENTER_CONTROLS);
  return intent !== 'back' && target.matches(ARROW_CONTROLS);
};

/**
 * The keyboard's way into the input router: turns a key press into the intent a
 * controller would have sent. The only place that reads keys for navigation.
 *
 * The arrow keys are the D-pad: they move to the next control in view, and
 * scroll when there is none, so a page scrolls without being clicked first.
 * Every other scrolling key (Space, Page Up and Down, Home, End) stays with the
 * browser. A DOS game keeps all of its keys, because a focused iframe never
 * passes them up here.
 *
 * It listens on `window`, last in line, and `preventDefault()` is how anything
 * nearer the key says "mine": the tabs' arrow keys, for one. Handled keys are
 * prevented in turn, so the browser does not act on them as well.
 *
 * @param dispatch - Sends the intent to the topmost scope; false when nothing took it.
 */
export const useKeyboardIntents = (dispatch: (intent: GamepadIntent) => boolean) => {
  const lastRef = useRef({ at: 0, handled: false });

  useEventListener(typeof window === 'undefined' ? null : window, 'keydown', (event) => {
    const intent = KEY_INTENTS[event.key];
    if (!intent || event.defaultPrevented || event.isComposing) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;

    const target = event.target as HTMLElement;
    if (belongsToTarget(target, intent)) {
      // Leaving the field comes before leaving the page, so a draft is not lost.
      if (intent === 'back') target.blur();
      return;
    }

    if (event.repeat) {
      if (!REPEATABLE_INTENTS.includes(intent)) return;
      // The OS repeats some thirty times a second. Keep the D-pad's pace.
      if (event.timeStamp - lastRef.current.at < GAMEPAD_TIMING.REPEAT_INTERVAL_MS) {
        if (lastRef.current.handled) event.preventDefault();
        return;
      }
    }

    const handled = dispatch(intent);
    lastRef.current = { at: event.timeStamp, handled };
    if (handled) event.preventDefault();
  });
};
