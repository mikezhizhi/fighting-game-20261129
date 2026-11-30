# Ember Clash — Two-Player Fighting Game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mikezhizhi/fighting-game-20261129/rank.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mikezhizhi/fighting-game-20261129/reward.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game built for the [make.fun bounty](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200): **"Make the best two-player fighting game"**. Two fighters, one sunset arena, best of three rounds — played on one keyboard, or against the CPU.

## The fighters

- **KAI, the Ember Brawler** — quick fists, a burning temper, and a fireball special that crosses the arena.
- **VEX, the Storm Duelist** — slower feet, longer legs, and a dashing storm strike that closes the distance in a blink.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit http://localhost:8080). No build step, no network requests — plain static files.

| | Player 1 | Player 2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block / crouch | S | ↓ |
| Punch | F | K |
| Kick | G | L |
| Special (50 meter) | H | ; |

- **1** — one player vs CPU · **2** — two players · **Enter** — confirm / rematch · **P** — pause · **M** — mute
- Punches are fast with short reach; kicks are slower with longer reach and more stun. Blocking eats chip damage instead of full damage. Meter fills as you fight — spend 50 on a special.
- First to win 2 rounds takes the match. Hits freeze the action for a frame, sparks fly, and the loser goes down on a K.O.

## Files

- `game/` — the game itself: `index.html` plus `src/` modules (one clear job each: `config`, `fighters`, `world`, `render`, `input`, `audio`, `shots`, `main`).
- `screenshots/` — four real renders of the game: the fight, character select, the fireball special, and the K.O.
- `main.ts` — the hand-in program that copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the screenshot scenes (`?shot=fight|select|special|ko&seed=1`).

## License

MIT — see [LICENSE](LICENSE).
