# THE TURNING MAZE ⟳

![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/Arkaeppz/the-turning-maze/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/Arkaeppz/the-turning-maze/reward.svg)

**1 wrong turn = 90°. Down is wherever the maze says.**

A maze game for the [make.fun "best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200)
where the maze itself is the antagonist. Reach the green EXIT — but step into
a dead end and the whole maze rotates 90 degrees, then gravity drops you down
whatever corridor now points down. A wrong turn does not just cost time; it
reorients the world and can drop you into a different part of the maze.

## The law

- **Wrong turn:** entering a dead end turns the world 90° clockwise, free and
  against your will. Then you fall.
- **Hand-turns (Q / E):** turn the world yourself, either way — rationed per
  level (4 down to 2) and priced at +5 steps, so spending one is a decision,
  not a habit. The panel prices it for you: *turn now, or walk the long
  corridor and let a dead end decide?*
- **Gravity:** always toward the bottom of the screen. The compass in the map
  panel turns with the world; the DOWN arrow never moves.

## Depth

- **6 seeded mazes** (11×9 → 21×17), same walls for every player, best times
  saved locally. Difficulty grows for a reason: more dead ends, braided loops,
  fewer hand-turns.
- **Gold key + locked gate** from level 3: the key hides in the dead end
  farthest from the exit, so the detour must be planned around the turning law.
- **Gems hide in dead ends** — the reward for risking a wrong turn, priced
  against the rotation it triggers.
- **A map that fills as you go:** charted corridors gild in, with player, exit,
  key, gems, gate and your own chalk marks (C) all charted.
- **Timed and counted:** time, steps, turns, falls, hand-turn charges, gems,
  score — plus a graded finish screen (S/A/B/C/D, stars, par, best time).
- Dead ends you have charted are tinted rose with a warning mark; the explored
  trail is drawn on the board. Sound is pure WebAudio oscillators.

## Play

Open `game/index.html` in a desktop browser (works from `file://`, no network),
or serve the folder: `python3 -m http.server -d game`.

- Arrows / WASD — walk · Q / E — turn the world · C — chalk · R — restart
- M — mute · Esc — level select · mouse: click a corridor or the panel buttons

## Structure

Vanilla JS + canvas 2D, no libraries. One job per file under `game/js/`:
`levels.js` (the six mazes), `maze-gen.js` (seeded generation + maze
questions), `player.js` (run state, movement, gravity), `rotate.js` (turning
the world, by law or by hand), `hud.js` (law banner, counters, minimap,
dilemma card), `render.js` (the turning board), `audio.js` (WebAudio sounds),
`main.js` (boot, input, loop, screenshot staging via `?shot=cover|rotate|key|finish`).

`main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

MIT licensed. Original idea, art, sounds and names.
