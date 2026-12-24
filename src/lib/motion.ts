/**
 * How much the site moves.
 *
 * A visitor chooses in the Guide's settings; "system" follows the operating
 * system. What that comes down to is `<html data-motion="full|reduced">`, the
 * one thing everything reads:
 * - CSS through `--motion`, `--motion-loop` and the shared rule in globals.css
 * - components through `useMotionReduced`, other code through `isMotionReduced`
 * - framer-motion through `MotionProvider`
 *
 * Nothing else should ask for `prefers-reduced-motion`: that does not know what
 * the visitor chose.
 */
export type MotionChoice = 'system' | 'full' | 'reduced';

const STORAGE_KEY = 'sorosfebria-motion';
const SYSTEM_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Runs in <head>, so the attribute is there before anything is painted, and
 * again whenever the system setting changes.
 */
export const MOTION_SCRIPT = `(function(){
var system=matchMedia('${SYSTEM_QUERY}');
function set(){
var choice;try{choice=localStorage.getItem('${STORAGE_KEY}')}catch(e){}
document.documentElement.dataset.motion=choice==='full'||choice==='reduced'?choice:system.matches?'reduced':'full'}
set();system.addEventListener('change',set)})()`;

/** This visit's choice, for browsers that block storage. */
let chosen: MotionChoice | null = null;

export const getMotionChoice = (): MotionChoice => {
  if (chosen) return chosen;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'full' || saved === 'reduced' ? saved : 'system';
  } catch {
    return 'system';
  }
};

export const chooseMotion = (choice: MotionChoice) => {
  chosen = choice;
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // The choice lasts until the page is reloaded.
  }
  const system = window.matchMedia(SYSTEM_QUERY).matches ? 'reduced' : 'full';
  document.documentElement.dataset.motion = choice === 'system' ? system : choice;
};

export const isMotionReduced = (): boolean =>
  typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced';

/** For `scrollTo` and friends: a behavior given there overrides the stylesheet. */
export const scrollBehavior = (): ScrollBehavior => (isMotionReduced() ? 'instant' : 'smooth');
