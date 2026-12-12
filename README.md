# Crystal Cavern — a luminous maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/201371KKP/makefun-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/201371KKP/makefun-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete, original crystal-cavern maze game, entered in the
[make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
It runs offline in a desktop browser from its own static files: open
`game/index.html`, no network needed, no build step.

## Run it

```sh
python3 -m http.server --directory game 8000
# then open http://localhost:8000 in a desktop browser
```

## The game

Deep under the mountain, three crystal caverns wait in the dark. Each one
is a maze of violet crystal walls lit by torches, and somewhere inside it
a portal ring glows — the exit, locked until you have found every key the
cavern hides. You carry the only light, so the cavern reveals itself a
few steps at a time, and the map at your side fills in as you explore.

- Three levels of growing mazes (13×9, then 17×11, then 21×13 cells),
  each generated from a seed with a recursive-backtracker, so every run
  of a level is the same fair maze
- Keys before freedom: one key in the first cavern, up to three in the
  last; the portal reads EXIT LOCKED with a padlock until the last key
  turns, then EXIT OPEN
- A minimap that fills in as you explore: fog of war on the main view,
  and a sidebar map showing only the tiles you have seen, your position,
  the keys still out there, the exit, and how much of the cavern you
  have explored, as a percentage
- A timed run with a step counter: the HUD tracks time, steps, keys,
  crystals, score, level, and the exit state at a glance
- Crystal collectibles worth 100 points each, spike traps that cost you
  five seconds and shake the screen, a time bonus for clearing a level
  quickly, your best time kept locally, and a win screen with your total
  time and score after the third cavern
- Controls: arrow keys or WASD to walk, or click any corridor and the
  game pathfinds there for you (breadth-first search); Enter to start,
  R to restart, M to mute
- Synthesised WebAudio sounds — footsteps, keys, crystals, the portal —
  with no audio files and no network requests of any kind

## Files

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored
  make.fun library (`vendor/makefun-game.ts`, copied from the kit
  unchanged)
- `game/index.html` — the page, HUD, and title / level-done / win overlays
- `game/style.css` — layout and overlays
- `game/src/config.js` — levels, tuning, and the cavern palette
- `game/src/random.js` — the seeded RNG (mulberry32)
- `game/src/maze.js` — maze generation and BFS pathfinding
- `game/src/world.js` — the rules: movement, keys, crystals, traps,
  timer, steps, fog of war
- `game/src/render.js` — cavern drawing, fog, minimap, and HUD
- `game/src/input.js` — keyboard and click-to-move
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/shots.js` — screenshot staging (`?shot=title|play|map|win`),
  which plays the real rules so every screenshot is a real render
- `game/src/main.js` — the game loop and screens
- `screenshots/` — 4 real renders (1280×800): title, mid-play with the
  exit open, exploring with a key in sight, and the win screen

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
