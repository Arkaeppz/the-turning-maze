# HE WALKS WHEN YOU WALK

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Arkaeppz/the-turning-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Arkaeppz/the-turning-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Built for make.fun: https://make.fun/bounty/best-maze-game-20261212-1200

**1 step you = 1 step him.** The Warden guards the exit of a carved
stone maze, and every step you take, he takes one too — straight
down the shortest road to you. Standing still is safe and useless.
Every gem detour is priced in cells he closes behind you: the panel
counts the nearest gem live (+150 pts, he closes N cells). If he
touches you, he takes a heart and 200 points, then returns to his
door. Three hearts, twenty-four depths, one law.

## How to play

- **Arrows / WASD** or click a neighbouring cell to move. Every move
  is answered by a Warden step.
- **1 Snare** — he does not walk for 5 of your steps.
- **2 Decoy** — he hunts a false lantern for 8 steps.
- **3 Sprint** — 4 steps he cannot answer.
- **4 Veil** — he walks blind for 6 steps.
- **R** restarts the depth, **Enter** descends after a finish.
- From depth 3 the exit is gated: the key hides in a far dead end,
  and the detour is priced in his footsteps.
- The minimap fills gold as you explore; his violet mark is always
  on it. Runs are timed against par and graded S+ to D on time,
  times caught and gems.

## Content

24 seeded depths, 156 gems in dead ends, 22 key-gated depths, four
rationed tools in the belt. Every depth is harder for a stated
reason: bigger grid, more gems worth the detour, fewer tool charges,
tighter par — and he always starts on his door, walking.

## Structure

- `game/js/levels.js` — the twenty-four depths and their par times
- `game/js/maze-gen.js` — seeded generation and road distances
- `game/js/render.js` — the painted frame, Warden, HUD, tool belt
- `game/js/main.js` — game state, the law, tools, grading
- `game/js/audio.js` — synthesized stone, chime and bell sounds
- `main.ts` — hands the game and screenshots in with the kit library

Serve `game/` with any static server and open `index.html`; it plays
offline with no network request.
