# More skins for the media player

The player can wear the classic Windows Media Player skins kept by the Internet Archive, picked from a
wardrobe beside it.

## The wardrobe

"More skins" takes the player on stage. The layout is the Xbox 360 avatar editor of 2008: whoever is being
dressed stands on the left, and the clothes hang in a curved three by three grid beside them.

- `standIn` in `windowUtils` puts the player on the floor and shrinks it when the skin is larger than its
  half. Dragging is off there, and closing puts the window back where it was.
- The beam of light is on while a skin is on its way from the Archive.
- LB and RB change category. Off the side of the grid is the next page. A search looks in every category.
- A skin hangs there without a box around it. The Archive's screenshots were all taken in front of the same
  blue desktop, so that one colour is made transparent, and the light around the chosen one is a filter
  that follows its outline. A page of nine is about 800 KB.
- Skins with a picture come first. The Archive has none for the rest, so those show a silver note.
- The categories are `SKIN_GROUPS`, given to each skin by hand in `archiveSkins.json`.

## How it works

- **Nothing is copied here.** The skins belong to Microsoft, film studios, game publishers and many
  others, and carry no licence to publish them. `archiveSkins.json` holds only names, sizes and
  credits. The visitor's browser fetches a skin from `archive.org/cors/`, the address that lets other
  sites read a file, when it is picked. Headspace and Cerulean stay installed, so the player works
  without the Archive.
- **A `.wmz` is a zip.** `skinArchive.ts` unpacks it with the browser's `DecompressionStream`. It
  refuses anything that would unpack to more than 64 MB.
- **No skin script runs.** They are JScript written by strangers. `skinCommands.ts` recognises the
  calls every skin shares, such as `player.controls.play()`, and leaves the rest alone.
- **What a script would have done first.** Many skins open a preview before the main window, or start
  with the controls hidden behind an entrance. The parser picks the first window that can play, and
  shows a hidden part when it holds the Play button.
- **The skin on screen stays until the next one is ready.** The Archive can be slow or down, so the
  player keeps working meanwhile and says what it is waiting for. A remembered skin that cannot be
  fetched is replaced by Headspace for that visit.
- **Credit.** The wardrobe always shows and links the source, each skin's title names its author, and the
  Archive is on the Assets credits page.

## How the list was made

The Archive's three collections hold 285 different skins. 16 were set aside unopened: over 8 MB, no Play
button the parser can find, already installed, or not downloadable. The other 269 were opened in the
built site, Play was clicked with a real pointer, and each result was looked at. 199 draw properly, play
and are not a repeat. To add one, do the same and add its row; `body` is the part of the window that is
drawn.

## Known limitations

- Buttons that need a skin's own script do nothing: its drawers, animations, playlist and equalizer
  windows.
- Some skins have no Close or Minimize that works here. Escape, B and the music button close the player.
- The Archive is slow: a skin took between 3 and 14 seconds to arrive when this was built.
- The wardrobe is not on phones, where the skin picker has no room.

## Verification

`e2e/skins.spec.ts`, with a small skin drawn for the tests: it plays, is remembered, and does not take the
player down when the Archive does not answer.
