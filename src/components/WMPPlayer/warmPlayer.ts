/** Getting the player ready before it is asked for, so that Play is near instant. */

/** Load the window's code and YouTube's player. Asking twice costs nothing. */
export const warmPlayer = (): void => {
  void import('./GlobalWMPPlayer');
  void import('@/lib/wmp/youtubeEngine').then(({ warmYouTube }) => warmYouTube());
};

export const isWorthWarming = (): boolean => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return !connection?.saveData && window.matchMedia('(width > 768px)').matches;
};

/** Run once the page has settled. @returns what calls it off */
export const whenIdle = (run: () => void): (() => void) => {
  if (!('requestIdleCallback' in window)) {
    const timer = setTimeout(run, 3000);
    return () => clearTimeout(timer);
  }
  const idle = window.requestIdleCallback(run);
  return () => window.cancelIdleCallback(idle);
};
