# Controller and keyboard: open, read, go back

Everything reachable from the dashboard can now be opened, read and left with only a controller, or
only a keyboard. Follows [phase 1](./phase1-focusability-complete.md) and
[phase 2](./phase2-gamepad-input-layer-complete.md), and replaces the parts of phase 2 that say the
keyboard has its own listeners.

## What was wrong

| Problem | Cause |
|---|---|
| A and Enter opened nothing on the dashboard | Moving through the stack never moved DOM focus. |
| Escape did not close pages | Only B was on the scope stack; each Escape was a separate listener. |
| `/card`, the credits and `/toast-demo` trapped a controller | They registered no scope. |
| Pages without links could not be read | Directions only moved focus, and the right stick was unused. |
| D-pad down on `/games` bounced sideways | Cards in a row differ in height, so their centres do too. |
| A minimised player swallowed the controller | Its scope stayed on while only the chip was showing. |

## How it works now

- `useKeyboardIntents` turns keys into the intents a controller sends. `GamepadProvider` gives both to
  the topmost scope.
- `useSpatialScope` is a scope whose directions move focus around a container. Pages, the popover, the
  credits, `/card` and the toast demo use it.
- `useSpatialNavigation` only moves to what is in view. Otherwise it scrolls a step, first the area
  around the focus, then the ones around that.
- Screens sit below overlays in the stack, whichever mounted last, so a player that outlives its page
  keeps the input.
- The right stick scrolls the topmost scope. Start opens the Guide.

## Verification

`e2e/input.spec.ts`, with a simulated controller and a real keyboard: 55 of its 79 desktop tests failed
before the change and all pass after it. **No physical controller was used.**

## Known limitations

- Leaving a page returns to the first card of the first blade, not to the card that opened it.
- The controller cannot reach the volume slider on the dashboard. The keyboard can, with Tab. The music
  button and a minimised player are on X: see [the player](./wmp-player-access-complete.md).
- The right stick scrolls the Guide only once focus is inside it.
- Escape does nothing on a game's page. It belongs to the game; hold B, or use Power off.
