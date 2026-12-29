/**
 * Response headers that tell the browser what a page of this site may do.
 *
 * Two content policies are sent. `ENFORCED` holds the rules no page depends on.
 * `REPORTED` is the complete list of what the pages load; the browser logs what
 * falls outside it and blocks nothing. `e2e/headers.spec.ts` fails on such a log,
 * so a page that starts loading from a new host adds it here.
 *
 * Inline scripts stay allowed: the pages are prerendered, and the one-time codes
 * that would replace them need a server render per visit.
 */
const policy = (directives) =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(' '))
    .join('; ');

const ENFORCED = {
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  // The DOS games run in a frame of our own, so not 'none'.
  'frame-ancestors': ["'self'"],
  'object-src': ["'none'"],
};

const REPORTED = {
  ...ENFORCED,
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-inline'",
    // The Game Boy emulator is WebAssembly.
    "'wasm-unsafe-eval'",
    // The media player's YouTube engine.
    'https://www.youtube.com',
  ],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    'https://res.cloudinary.com',
    'https://avatars.githubusercontent.com',
    'https://img.shields.io',
    'https://leetcard.jacoblin.cool',
    // Album covers on the player's screen.
    'https://i.ytimg.com',
    // Previews in the player's skin gallery.
    'https://archive.org',
  ],
  'font-src': ["'self'", 'data:'],
  'media-src': ["'self'", 'blob:'],
  'connect-src': [
    "'self'",
    // The media player's skins.
    'https://archive.org',
  ],
  'worker-src': ["'self'", 'blob:'],
  'frame-src': ["'self'", 'https://open.spotify.com', 'https://www.youtube.com'],
};

/** The DOS emulator builds functions from text. Its frame may; the site may not. */
const REPORTED_IN_EMULATOR = {
  ...REPORTED,
  'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
};

/** Nothing here asks for these, so no embed gets to ask either. */
const UNUSED_FEATURES = [
  'bluetooth',
  'camera',
  'display-capture',
  'geolocation',
  'hid',
  'microphone',
  'payment',
  'serial',
  'usb',
];

export const emulatorHeaders = [
  { key: 'Content-Security-Policy-Report-Only', value: policy(REPORTED_IN_EMULATOR) },
];

export const securityHeaders = [
  { key: 'Content-Security-Policy', value: policy(ENFORCED) },
  { key: 'Content-Security-Policy-Report-Only', value: policy(REPORTED) },
  // For browsers that predate `frame-ancestors`.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: UNUSED_FEATURES.map((feature) => `${feature}=()`).join(', '),
  },
];
