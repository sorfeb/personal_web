# The media player without a mouse

Every control that works in the Windows Media Player window can be used by keyboard, controller and
touch as well as mouse.

## How it works

- **Buttons.** A `<buttongroup>` is one picture with a colour map. `regionMapper` turns each colour into
  a box and an outline, and `WMPButton` puts a real `<button>` there, cut to that outline with
  `clip-path`. The browser then does hit-testing, hover and activation. Regions without a handler get no
  button. Each one lights only its own piece of the hover bitmap.
- **Focus ring.** `--focus-ring-wmp` is a filter, so it traces the artwork's silhouette.
- **Sliders.** Seek and volume are `<input type="range">`, invisible over the artwork. Balance and the
  equalizer change nothing, so they are only drawn.
- **Play and Pause.** headspace draws Pause over Play. Only the visible one can be focused, and focus
  moves to it when they swap.
- **Placement.** `windowUtils` works out the position on every render from the saved one, the viewport
  and the skin's `body` (see `skinRegistry.ts`). A resize cannot lose the window, and when a drawer opens
  past the edge of the screen the window moves aside until it closes.
- **Focus.** Opening without a pointer focuses Play once the skin has loaded. Closing gives focus back.

## The controller

X on the dashboard presses the music button. It opens the player, or brings back a minimised one. The
D-pad stays with the blades and cards, and Start with the Guide. Inside the player left and right move a
slider, and up and down leave it.

## Verification

`e2e/player.spec.ts`, with a real keyboard, synthetic touches and a simulated controller. **No physical
controller or phone was used.**

## Known limitations

- X is a dashboard shortcut. On other pages the controller goes back first; on `/music` the Show Player
  button also restores a minimised player.
- With the keyboard, all four arrows move a slider, as in every browser. Tab leaves it.
- The equalizer, balance and visualiser still do nothing.
