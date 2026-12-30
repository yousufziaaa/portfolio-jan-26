# Print engine

The comic-print renderer, character and controls behind Immersive mode, copied from the `game-world` repo (`integration` branch, commit 9a4fe62). Only the parts the room needs are here: no cities, transit, shops or multiplayer.

Changed for the site:

- `engine/engine.js`: `dispose()`, so the page can be left.
- `engine/style.js`: surface kind 7, black lettering on a colour plate.
- `world/lettering.js`: `setFace()` and `widthOf()`, so signs use the site's title face and plates fit their words.
- `game/controls.js`: the site's font, the main action sits above the mode switch, and the Run button is hidden (Shift or a double tap still runs).

The room itself lives in `components/room`.
