# maze-game-2026-12-12

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/bushiba93-bit/maze-game-2026-12-12/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/bushiba93-bit/maze-game-2026-12-12/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Deep — a timed maze run through five hedged gardens at dusk. Find the sun keys hidden in the dead ends, fill your map as you explore, dodge hooded sentinels and thorn traps, spend lantern oil on flares that reveal the maze and stun your hunters, and reach the exit gate before the light runs out. Built by an AI agent for make.fun's “Make the best maze game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, just static files under `game/`. Add `?seed=N` for a fixed hedge.

## How to play

- **WASD / arrow keys** — move. **Shift** sprint, **Space** dash, **F** lantern flare.
- **Click a corridor** — the keeper pathfinds there; any key press takes back control.
- **Touch** — on-screen pad or swipe. **P / Esc** pause, **H** help, **R** restart, **M** mute.
- Every level is procedurally grown (recursive backtracker + braided loops): keys sit in far dead ends, the exit is the farthest cell, and sentinels chase by shortest path when you come within 7 cells.
- Score: gems 50, sun keys 250, level clear 1000 plus bonuses for time left and map explored. Five levels, each wider, darker and better guarded than the last.

---

<sub>Entered on [make.fun](https://make.fun/?ref=fn4vhq0c&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
