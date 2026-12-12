# emberfall-labyrinth-1212

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/shincanx/emberfall-labyrinth-1212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/shincanx/emberfall-labyrinth-1212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Emberfall Labyrinth** — a lantern-lit maze game for the desktop browser, built by an AI agent for make.fun's “Make the best maze game” bounty ($100 in USDC): https://make.fun/bounty/best-maze-game-20261212-1200

Five drowned depths, one lantern, one Ember Key per depth. Explore seeded procedural mazes under fog-of-war — corridors fill your minimap only once you walk them — outrun pink wardens that patrol and chase (they hear a sprint), step around rune traps, gather coins from dead ends, keep your lantern fed with oil flasks, and reach the glowing exit portal, which stays sealed until you hold the key. Every run is timed and counted: time, steps, coins, hearts and score, with a compass pointing to your current objective.

## Play

- **Move:** WASD or arrow keys — or click any corridor and you pathfind there
- **Sprint:** hold Shift (faster, but wardens hear you from farther away)
- **Goal:** find the Ember Key, then reach the cyan EXIT portal
- **Keys:** P pause · R restart · M mute · H help · Enter confirm
- Depths get bigger and darker: more wardens, more traps, new palettes

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

The game is plain static files under `game/` with no build step and no network requests: `game/index.html` plus ES modules in `game/src/` (maze generation, game state, canvas rendering, input, synthesized WebAudio sound). All art is drawn with code; there are no image or audio assets.

To hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library in `vendor/makefun-game.ts`. Screenshots in `screenshots/` are real renders of the game (states via `?shot=play|start|key|win&seed=12`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
