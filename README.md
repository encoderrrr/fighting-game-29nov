# fighting-game-29nov

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/encoderrrr/fighting-game-29nov/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/encoderrrr/fighting-game-29nov/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Entry for the [make.fun "Make the best two-player fighting game" bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

## The game

**Ember Clash** is a complete two-player fighting game on one screen: **ASH the Ember Fox** against **ROOK the Stone Heron**, duelling on a wooden rooftop dojo at sunset. Best of 3 rounds, 60 seconds a round, first to 2 round wins takes the match.

- **Moves with distinct reach and recovery** — jab (fast, short), kick (longer, slower), and a special (Ember Rush / Stone Slam) that lunges across the arena and costs 50 meter. Meter builds by landing hits and blocking.
- **A match-up to learn** — Ash is fast with long, light pokes; Rook is slow with short, heavy blows. Blocking eats chip damage, so turtling loses; jumping, spacing and reading the opponent's recovery win rounds.
- **Feel** — hitstop freezes the action on clean hits, heavy hits shake the screen, hit sparks and dust fly, fighters flash when their special is ready, and a K.O. ends the round with a slow fall.
- **Look** — both fighters are drawn in code with distinct silhouettes and colours (slim orange fox with ears and scarf; bulky teal heron with headband and shoulder pads) over a sunset stage with a torii gate, swaying lanterns and drifting embers. All sounds and the music loop are synthesized with WebAudio — no files, no network.

## Controls

| | Move | Jump | Block | Jab | Kick | Special |
|---|---|---|---|---|---|---|
| **P1 — ASH** | A / D | W | S | F | G | H |
| **P2 — ROOK** | ← / → | ↑ | ↓ | , | . | / |

Mouse: click FIGHT on the title screen, or click a side of the arena during a fight to throw that side's jab. `Enter` starts, `R` rematches, `C` toggles a CPU opponent for P2 (solo practice), `M` toggles music.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` opens in desktop Chrome with no build step and no network requests. Screenshot scenes (`?shot=title|cover|brawl|ko`) stage a scene with the same code the player uses.

## Layout

- `game/index.html`, `game/style.css` — page and controls
- `game/src/fighter.js` — movement, jumps, blocking, move data, hitboxes
- `game/src/stage.js` — the sunset rooftop dojo, drawn in code
- `game/src/render.js` — fighters, HUD, particles, banners
- `game/src/input.js` — keyboard for both players + mouse
- `game/src/audio.js` — synthesized WebAudio sounds and music
- `game/src/main.js` — game loop, rounds, timer, hitstop, CPU opponent
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=encoderrrr&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
