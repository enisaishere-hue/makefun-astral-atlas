# Astral Atlas — Survey of the Veyl Sector

[![make.fun competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=m5sysagx)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/enisaishere-hue/makefun-astral-atlas/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=m5sysagx)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/enisaishere-hue/makefun-astral-atlas/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=m5sysagx)

**Astral Atlas** is a complete 2D space exploration game, built for the
[make.fun "Make the best space exploration game" bounty](https://make.fun/c/best-space-exploration-game-20261204-1200?ref=m5sysagx).
You are the survey pilot of the SS Kestrel, mapping the uncharted Veyl sector:
twelve named worlds, wrecks and wonders — a ringed gas giant, an ice moon, a
derelict station, a counting anomaly — each with its own surface, resources and
discovery log entry.

Fly with thrust and drift under the star's gravity, manage fuel (dock at
Kestrel Anchorage to refuel, or scoop helium-3 from Marlowe's rings), hold E to
scan planets, mine the Shatter belt, sell ore and helium-3 to fit better
scanners, tanks and hull plating, and dodge solar flares and asteroid storms.
Survey all 12 targets and bring the Kestrel home to win; run dry or lose the
hull and the survey is over.

Everything is original and drawn or synthesised in code: no external assets, no
network requests, no copied art, names or sounds. The sector is procedurally
built from a fixed seed, so every run maps the same sky.

## How to play

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

- **W / ↑** thrust · **A / D** steer · **E (hold)** scan · **SPACE (hold)** mine
- **F** sell cargo while docked · **1 / 2 / 3** buy upgrades while docked
- **P** pause · **M** mute · **R** restart · **Enter / click** launch

## Layout

- `game/` — the playable game, static files only (`index.html` + `src/`)
- `game/src/` — one job per file: `config`, `random`, `sector`, `physics`,
  `survey`, `hazards`, `audio`, `input`, `log`, `render`, `shots`, `main`
- `screenshots/` — four real renders of the game, taken in a browser
- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the deterministic `?shot=` poses behind the screenshots

## Build the entry output

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```
