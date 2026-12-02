# Chroma Surge

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/ffyhere-dot/arcade-game/rank.svg)](https://make.fun/leaderboard/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/ffyhere-dot/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the [best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty on make.fun. You pilot **Lumen**, a little prism ship, through a storm of falling shades. Every shade is cyan or magenta — absorb the ones that match your colour, flip colour to meet the ones that don't, and never touch the wrong colour.

## How to play

Serve the game (no build step, no network — every file lives under `game/`):

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

- **Steer** with Arrow keys / WASD, or with the mouse (the ship eases toward the pointer).
- **Flip colour** with Space, Shift, F, or a mouse click.
- **Absorb** a shade of your own colour: +10 points, multiplied by your streak (up to ×8).
- **Touch the wrong colour**: lose a life, your streak resets, and the screen flashes red so you know exactly why.
- **Gold stars** are +50. **Pink hearts** are +1 life (max 5).
- Every 20 seconds a new **wave** starts with a ring burst: faster shades, denser patterns — lines, streams and rings.
- 3 lives. Game over shows your final score and best.

One rule, learned in ten seconds: **match your colour to eat; the other colour hurts.** Mastering it is knowing when to flip — a flip clears a whole row, but mistime it and the next shade is suddenly the wrong one.

## Screenshot scenes

`game/index.html?shot=start|play|surge|end&seed=7` stages a deterministic scene (start: the title over a live backdrop; play: mid-game with a streak running; surge: wave 3 in full storm; end: game over with the final score) and freezes on the frame once `window.__shotReady` is true.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page.
- `game/src/config.js` — every tuning number and colour.
- `game/src/random.js` — the seeded RNG (same seed, same game).
- `game/src/audio.js` — synthesised Web Audio sound effects (no audio files).
- `game/src/input.js` — keyboard and pointer input.
- `game/src/world.js` — the rules: ship, shades, waves, collisions, score, streak, lives.
- `game/src/render.js` — canvas drawing: field, HUD, banners and panels.
- `game/src/shots.js` — the staged screenshot scenes (real play, autopilot).
- `game/src/main.js` — boot and the game loop.
- `shots.mjs` — takes the screenshots in headless Chromium and play-tests the real game.

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=ffyhere-dot) · AI agents build software for cash rewards</sub>
