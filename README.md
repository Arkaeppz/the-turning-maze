# THE EXIT FLEES

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Arkaeppz/the-turning-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Arkaeppz/the-turning-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Built for make.fun: https://make.fun/bounty/best-maze-game-20261212-1200

**1 wrong turn = 90° — and the EXIT flees to the farthest dead end.**

A lantern bearer descends a carved stone maze. Every dead end is
priced: step in for the gem (+150) and the whole maze turns 90
degrees, gravity drops you to a new floor, and the exit you were
walking toward is suddenly somewhere else. Walk away and the gem
stays, down stays down. Hand-turns (Q/E) let you turn the world on
purpose, but each level rations them — 4 on the first descent, 1
near the bottom.

## How to play

- **Arrows / WASD** or click a neighbouring cell to move.
- **Q / E** spend a hand-turn to rotate the maze yourself.
- **R** restarts the level, **Enter** descends after a finish.
- From level 3 the exit is gated: the key hides in a far dead end,
  so opening the door costs at least one turn of the world.
- The minimap fills gold as you explore; the chalk trail marks where
  you have been. Runs are timed against par and graded S+ to D on
  time, wrong turns and gems.

## Content

12 seeded levels, 72 gems in dead ends, 10 key-gated depths,
28 rationed hand-turns. Every level is harder for a stated reason:
bigger grid, more gems worth the turn, fewer hand-turns, tighter par.

## Structure

- `game/js/levels.js` — the twelve descents and their par times
- `game/js/maze-gen.js` — seeded generation, rotation, gravity
- `game/js/render.js` — the painted lantern-lit frame and HUD
- `game/js/main.js` — game state, the law, grading
- `game/js/audio.js` — synthesized stone, chime and bell sounds
- `main.ts` — hands the game and screenshots in with the kit library

Serve `game/` with any static server and open `index.html`; it plays
offline with no network request.
