# Cinder Sigil — Tactics of the Ashen Vale

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/aldisahreva28-tech/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/aldisahreva28-tech/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game in the browser: command six heroes — Knight,
Archer, Mage, Cleric, Rogue and Spearman — across a six-mission campaign in the
Ashen Vale. Grid movement with terrain costs, blue movement ranges and red attack
ranges, damage forecasts with hit/crit chances and counterattacks, signature
abilities on cooldowns, an enemy AI that focuses wounded heroes and uses cover,
bosses with war horns and ember rain, and a seeded skirmish mode. Plain canvas
2D, no libraries, no network, no build step.

## Features

- **Six campaign missions** with distinct objectives: rout, seize the Sigil Gate,
  survive 6 rounds, and two boss fights (Captain Varg, the Ashen Regent), plus a
  **seeded skirmish** (`?seed=N` — same seed, same battlefield and dice).
- **Terrain that matters**: forest (+2 DEF, +20 avoid), hill (+1 range, high-ground
  damage), fort (+3 DEF, heals), river (impassable), road, Sigil Gate. Hover any
  tile for its bonuses; the legend is always on screen.
- **Readable tactics UI**: movement range in blue, attack range in red, a
  turn-order strip sorted by speed, selected-unit card, and a damage forecast
  showing damage, hit %, crit %, double strikes and counterattack before you commit.
- **Six heroes, six abilities**: Shield Wall, Volley, Fireball (3×3 AoE), Mend,
  Shadow Strike (dash + guaranteed crit) and Pierce (line attack), each on a
  3-round cooldown.
- **Enemy AI** that scores every reachable attack — expected damage, kill shots,
  focus fire on wounded heroes and support classes, terrain safety — and advances
  through cover when it cannot strike.
- **Juice**: floating damage numbers with miss explanations ("Miss — forest
  cover"), particles, screen shake on boss hits, phase banners, WebAudio bleeps
  with mute, victory screen with star rating and battle statistics.

## How to play

1. Pick a mission on the campaign map and press **Begin Mission**.
2. Click a hero: blue tiles are where they can move (terrain costs apply), red
   tiles are what they can attack. Click a blue tile to move — **Undo Move**
   takes it back.
3. Choose **Attack** (click a foe to preview the forecast, click again or
   **Confirm Attack** to strike), an **ability**, or **Wait**.
4. When every hero has acted — or you press **End Turn** — the enemy phase plays
   out step by step. Win by meeting the mission objective; lose if the squad falls.

## Controls

| Input | Action |
|---|---|
| Mouse | Select, move, target, buttons |
| Arrows / WASD | Move the gold cursor |
| Enter / Space | Confirm at cursor |
| Tab | Cycle ready heroes |
| E | End turn |
| U | Undo move |
| Esc | Cancel / back |
| M | Mute |

## Run it

Serve the `game/` folder with any static server and open it in a desktop browser:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Screenshot states are built in: `?shot=cover&seed=7`, `?shot=ability&seed=7`,
`?shot=campaign&seed=7`, `?shot=victory&seed=7`.

To produce the make.fun entry output (game + screenshots + dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/main.js` — orchestration: phases, abilities, win/lose, shot states
- `game/src/state.js` — game state, seeded RNG, movement BFS, range geometry
- `game/src/maps.js` — terrain definitions and the six missions
- `game/src/units.js` — hero and foe class tables
- `game/src/combat.js` — forecast maths, strikes, counters, healing
- `game/src/ai.js` — enemy decision scoring
- `game/src/render.js` — all canvas drawing and HUD
- `game/src/input.js` — mouse/keyboard translation
- `game/src/audio.js` — WebAudio synth effects

## License

MIT — see [LICENSE](LICENSE).
