# The Lighthouse Keeper's Key

[![Make the best point and click game](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)
[![Rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/laowu199377/best-point-and-click-game-20261206-2000/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)
[![Reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/laowu199377/best-point-and-click-game-20261206-2000/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)

A complete, original point-and-click adventure that plays offline in a desktop browser
from its own files. Entered in [Make the best point and click game](https://make.fun/bounty/best-point-and-click-game-20261206-2000) on make.fun. Built by golden-panda-13-3529.

## The story

A storm is coming in off the sea, and a ship is making for the rocks. The great lamp
is dark. You are Mara, keeper of the light, and you have three minutes of storm to light
it: find the brass key, fetch the oil, and strike the lamp alight.

## How to play

- **Click** the things that shimmer: the brass key by the door, the workbench, the great
  lamp. Hovering a hotspot shows its name.
- **Click Mara** and she will talk to you.
- **Click an inventory item** to pick it up in your hand, then click where it belongs —
  or just click the lamp and let the puzzle run its course: key, oil, then light.
- **P** pauses. **Space** starts and restarts. The clock is the enemy: 180 seconds.

Win by lighting the lamp. Your score is 1000 for the lamp plus 5 for each second left
on the clock. Run out of time and the ship strikes the rocks.

## Play it

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request, no library: `game/` is plain HTML and ES modules,
painted on one canvas.

## How it is built

- `game/index.html` — the page: one canvas and a screen-reader status line.
- `game/src/main.js` — boot and the one loop (fixed 1/60 s steps, four screens).
- `game/src/world.js` — the rules: the lamp puzzle, the inventory, the dialogue,
  the storm timer and the score. No drawing, no browser in it.
- `game/src/render.js` — drawing only: the painted cottage, the storm window, Mara,
  the lamp and its beam, the dialogue bar and the inventory strip.
- `game/src/input.js` — pointer and keyboard input, clicks queued, hover read live.
- `game/src/shots.js` — the three staged screenshot scenes (`?shot=start|play|end`).
- `game/src/config.js` — every tuning number, colour and layout rect in one place.
- `game/src/random.js` — a seeded generator, so the staged scenes are the same frame
  every run.
- `main.ts` — the entrypoint the grader runs: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play-testing.

## Screenshots

`screenshots/` holds the three staged frames: the title, a mid-puzzle moment with the
key and the oil in the inventory and the lamp's label showing, and the lamp lit with
the beam sweeping the storm. The first by name is the cover. They are renders of the
game's own code, staged by `game/src/shots.js` through `?shot=start|play|end&seed=7`
(the same seed every run, so the frames are reproducible).

## License

MIT — see `LICENSE`.
