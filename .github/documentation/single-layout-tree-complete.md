# One layout tree, and a site that idles

Phones were served the desktop dashboard, then swapped to the mobile one after hydration. Fixing
that uncovered a larger problem behind it, and several pages whose content was cut off.

## What was wrong

| Problem | Cause |
|---|---|
| Whole app remounted on every page load | `CRTFilterProvider` returned a fragment while loading, then a `Provider`. React treats that as a different tree. |
| Phones showed the desktop dashboard first | `useIsMobile` is `false` on the server, and `XboxDashboard` rendered a different component for each value. |
| Phones started the DOS emulator | Same cause: `/games/[slug]` mounted the emulator, then replaced it with "desktop only". |
| Constant main-thread work on idle pages | A `text-shadow` animation on an empty element, `top`/`left` animations, and a WebGL loop that never stopped. |
| Content cut off with no scrollbar | Overlaid headers, viewport-height guesses and flex items that would not shrink, inside an `overflow: hidden` document. |

## What changed

- **Dashboard:** one set of card elements. React sets each card's depth; CSS draws a stack, or a grid
  on portrait phones. Landscape phones put the blades beside the cards.
- **Page shell:** a grid of header and window, so titles cannot overlap content. On phones the window
  takes the space the floor reflection used.
- **Loaded on demand:** the media player and the profile Guide, both previously in the first load.
- **Animations:** page and card entrances are CSS. Framer Motion now loads only with the player and
  the Guide.
- **Water ripples:** start when idle. On touch they start on the first touch and stop once settled.
- **Shared components:** `/photos` and `/media` use `ImageGallery` (now keyboard-reachable);
  both credits pages use `RollingCredits`.

## Keeping it fixed

- `personal-web/no-viewport-layout` lint rule.
- `e2e/responsive.spec.ts`: unreachable content on every route, server-rendered elements surviving
  hydration, breakpoint crossing, and the emulator staying off on phones.

## Known limitations

- The media player cannot be dragged by touch. It opens centred on phones.
- On iOS the volume slider has no effect; Safari does not let pages set volume.
