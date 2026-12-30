import type { DosGame } from '@/data/gamesList';
import type { StartEmulator } from './types';

/**
 * Runs a DOS game in public/embed/dos.html.
 *
 * It is a frame because js-dos builds functions from text, which only that page may
 * do (security-headers.mjs). The two sides talk in key names; that page alone knows
 * the js-dos key codes. The keyboard needs nothing here: the frame holds the focus.
 */
export const startDos: StartEmulator<DosGame> = ({
  game,
  screen,
  volume: bootVolume,
  onStatus,
}) => {
  let volume = bootVolume;
  const frame = document.createElement('iframe');
  // The volume rides the URL, so the first sound is already at the right level.
  const query = new URLSearchParams({ bundle: game.bundleUrl, volume: String(bootVolume) });
  if (game.mouse) query.set('mouse', '1');
  frame.src = `/embed/dos.html?${query}`;
  frame.title = `${game.title} — DOS emulator`;
  frame.allow = 'autoplay; fullscreen';

  const post = (message: Record<string, unknown>) =>
    frame.contentWindow?.postMessage(message, window.location.origin);

  const handleMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    const type = (event.data as { type?: string } | null)?.type;

    if (type === 'dos:ci-ready') {
      // It hears nothing before this, so a change made during the boot is sent again.
      post({ type: 'dos:set-volume', volume });
      frame.focus({ preventScroll: true });
      onStatus('running');
    } else if (type === 'dos:exit') {
      onStatus('exited');
    }
  };

  window.addEventListener('message', handleMessage);
  screen.replaceChildren(frame);

  return {
    press: (button, down) => {
      const key = game.keys[button];
      if (key) post({ type: 'dos:key', key, pressed: down });
    },
    setVolume: (next) => {
      volume = next;
      post({ type: 'dos:set-volume', volume });
    },
    stop: () => {
      window.removeEventListener('message', handleMessage);
      frame.remove();
    },
  };
};
