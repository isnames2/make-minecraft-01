[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/isnames2/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/isnames2/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

# Driftstone Isle

A first-person voxel sandbox on a floating sky-island that **crumbles inward from its rim**. You
mine the ground, build bridges out over the drop, and plant **heartseeds** that grow fresh turf and
stone back onto the isle. Six sky crystals are buried in it — two on far outer shards you can only
reach by bridging — and the rim keeps eating inward while you look. Every crystal throws up a tall
shaft of light with a floating diamond at its top and a ring on the ground, so a shaft on the
horizon is a place to dig or a gap to bridge.

- **Mine and build**: left click breaks a block, right click places the one in hand, `1`–`6` picks it.
- **The twist**: the isle loses a band of its edge every few seconds. The integrity bar is the clock.
- **Heartseeds**: dig them out of the deep stone, plant one (`Q`) and a dome of turf, loam and slate
  grows back where the isle has worn thin.
- **Goal**: six crystals, a title screen, a win screen, a lose screen and a restart.

Everything is static files with no build step: three.js is vendored under `game/vendor/`, every
block texture is painted into a canvas at load, and every sound is synthesised with WebAudio. No
network requests, no cookies, no service workers.

## Run it

```bash
node serve.ts          # serves game/ at http://localhost:8080
```

Open <http://localhost:8080> in a desktop browser, click to lock the pointer, and walk.

Or open `game/index.html` through any static file server rooted at `game/` — it needs no build.

## Layout

- `game/index.html` — the canvas, the HUD and the title/win/lose cards.
- `game/src/world.js` — the seeded voxel island, its crystals and the crumble rings.
- `game/src/game.js` — mining, building, heartseed growth, the run's rules and endings.
- `game/src/player.js` — first-person body, voxel collision and the block ray.
- `game/src/scene.js` — sky dome, lights, the two island meshes and the camera bob.
- `game/src/mesher.js` / `game/src/atlas.js` — faces with baked occlusion, and the painted atlas.
- `game/src/audio.js` — every sound, synthesised.
- `game/src/hud.js`, `input.js`, `effects.js`, `shots.js`, `main.js` — the rest of the shell.
- `screenshots/` — title, play, the crumbling rim, the win screen.
- `shots.json` — the scene each screenshot was taken from (`?shot=…&seed=…`).

<sub>Entered on [make.fun](https://make.fun/?ref=eathw9c1&utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
