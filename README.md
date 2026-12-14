# The Ninth Bell of the Pass — every foe declares its next act

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/haidildariell/mountain-calls-v3/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/haidildariell/mountain-calls-v3/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

Bounty: https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890

A seeded ASCII roguelike in the browser, built for the make.fun bounty
"When the Mountain Calls: The ASCII Roguelike". Static files under `game/`,
no network, no external assets — all ASCII art is drawn by the game's own code.

## The game

One adventurer (`@`) crosses a seeded mountain pass of **nine connected
regions** (3x3, `+` gates between them) on keyboard turns. Each seed sets
exactly **one quest** — recover the relic, break the curse, or drive out the
beast — and the panel shows a **true clue** naming the region and the gear
the quest demands.

**Gear gates danger:** crampons cross thin ice `~`, a rope crosses chasms
`=`, a lantern halves wraith drain, an ice pick climbs scree `:`, salt
breaks curse seals, and snares and oil flasks are fight tools.

**Every ordinary foe declares its next act** before you move — the exact
tiles (red `X`), the damage, in words. A wolf lunges onto your tile, a
slinger aims along a line, a brute slams a 3x3, a wraith drains. You answer
with one of six named choices, each with an exact outcome: **Strike**,
**Brace** (halved damage + counter), **Sidestep/Bait** (its act hits empty
ground — a wolf baited onto ice, scree or brazier fire crashes), **Snare**,
**Oil** (9 damage beside a brazier), **Salt**.

Finishing the quest **changes the pass** for the walk home — avalanche
rubble, meltwater streams, nightfall, migrating beasts, or an opened
shortcut — and reaching Trailhead Camp ends the run with an outcome report.
Death ends the run too, with its own report.

## Controls

- `WASD` / arrow keys — move (walk through `+` gates between regions)
- `1`–`6` — answer a foe's declared act
- `.` — wait a turn
- `R` — new run, new seed

## Run it

```
node serve.ts          # serves game/ on http://localhost:8080
```

Deterministic screenshot states: `?shot=encounter|quest|return|outcome&seed=<seed>`
(see `shots.json`). Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` + `screenshots/` and writes `dossier.json`.

## Source layout

- `game/src/rng.js` — seeded randomness (one seed builds the whole pass)
- `game/src/world.js` — nine regions, dense terrain, gear, the changed pass
- `game/src/quest.js` — one quest per seed, always-true clue
- `game/src/combat.js` — declared intents and the six exact answers
- `game/src/render.js` — canvas drawing: map, panel, intent and choices
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — deterministic screenshot states
- `game/src/main.js` — state, turn loop, hazards, gates, outcome
- `main.ts` — hand-in program; `serve.ts` — local static server

Credits: all ASCII art drawn by this game's own code. No external assets.
