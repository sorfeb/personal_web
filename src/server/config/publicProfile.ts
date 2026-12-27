/**
 * What the site shows about a member, whatever is stored.
 *
 * Names and pictures come from GitHub, so they are someone else's text and
 * someone else's URL. They pass through here on the way in and on the way out:
 * the way out also covers rows written before these rules existed.
 */
const MAX_NAME_LENGTH = 40;
const FALLBACK_NAME = 'Player';
const PICTURE_HOST = 'avatars.githubusercontent.com';

/** One visible line: no control, zero-width or text-direction characters. */
export function publicName(name: string | null | undefined): string {
  const cleaned = (name ?? '').replace(/\s+/gu, ' ').replace(/\p{C}/gu, '').trim();
  // By code point, so the cut cannot split an emoji.
  return Array.from(cleaned).slice(0, MAX_NAME_LENGTH).join('').trim() || FALLBACK_NAME;
}

/**
 * Only GitHub's picture host. The browser of everyone reading the chat loads
 * this URL, so any other host would learn who is reading.
 */
export function publicPicture(url: string | null | undefined): string | null {
  if (!url || !URL.canParse(url)) return null;
  const { protocol, host } = new URL(url);
  return protocol === 'https:' && host === PICTURE_HOST ? url : null;
}
