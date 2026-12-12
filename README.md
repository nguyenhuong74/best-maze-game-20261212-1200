# 🏮 Lantern Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/nguyenhuong74/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/nguyenhuong74/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A torch-lit maze game for the make.fun best-maze-game bounty. You are the
lantern-bearer, dropped at the entrance of a dark labyrinth. Your light only
reaches a few cells ahead, your oil burns down as you walk, and the green
star at the far corner is the only way out. Five mazes, each bigger, darker
and busier than the last.

## How to play

- **Move:** WASD or arrow keys — or click any lit cell and the lantern-bearer walks there on their own.
- **Goal:** reach the glowing green ★ at the far corner of the maze.
- **Keys 🗝** open the amber doors that block the short route. A door without a key means the long way around.
- **Oil ◉** feeds your lantern. Pick up flasks to keep the light wide; run dry and you are left with a candle stub.
- **Compass 🧭 (C):** three uses per level — a gold arrow points at the exit for a few seconds.
- **Wardens 👁:** red patrol orbs drift the corridors. A touch costs 15 seconds and throws you back to the entrance.
- **The map fills as you go:** the minimap in the top-right corner lights up every cell your lantern has touched, and the HUD counts your time, steps, keys, oil and map coverage.

Finish all five mazes — The Gatehouse, The Cellars, The Archives, The Deep
Halls and The Heart — and the win screen totals your time and steps.

## Run it

Static files only, no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` — the page and HUD
- `game/src/config.js` — levels, palette, tuning
- `game/src/maze.js` — maze generation, doors, keys, route finding
- `game/src/input.js` — keyboard and click-to-walk input
- `game/src/minimap.js` — the explored map and its corner drawing
- `game/src/hud.js` — timer, steps, oil, keys, compass display
- `game/src/audio.js` — synthesized WebAudio sounds (no audio files)
- `game/src/render.js` — canvas drawing: maze, lantern, player, overlays
- `game/src/shots.js` — deterministic screenshot presets (`?shot=`)
- `game/src/main.js` — game loop, rules and level flow
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
