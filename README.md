# Emberwood — Survive the Long Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/dunz72/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/dunz72/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A lone forager, Wren, survives the Emberwood clearing. Gather wood, stone and
berries by day; craft a campfire, a shelter and spike walls before dusk; hold
the gloomwolves at the edge of the firelight through the night.

**Play:** WASD / arrows to move, E to gather, click or Space to swing the
hatchet, 1/2/3 to craft (campfire / shelter / spike wall), Q to eat a berry,
R to restart after falling.

**Rules of survival:** hunger always drains and starving eats health. A
campfire's light keeps wolves prowling the rim instead of closing in. A
shelter slowly mends wounds. Spike walls wound wolves that touch them. Dawn
ends the hunt — survive as many nights as you can.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored make.fun
library. The game is plain static files — no build step, no network requests.

## Layout

- `game/index.html` — the page, canvas and controls
- `game/src/main.js` — bootstrap and game loop
- `game/src/time.js` — the day clock (dawn, day, dusk, night)
- `game/src/world.js` — the clearing: pines, boulders, berry bushes, pond
- `game/src/input.js` — keyboard and mouse
- `game/src/player.js` — Wren: movement, gathering, hunger, health
- `game/src/crafting.js` — recipes and structures
- `game/src/creatures.js` — the gloomwolves
- `game/src/render.js` — all drawing, night lighting, weather, HUD
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|day|night|craft`)
- `game/src/random.js` — seeded random numbers
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
