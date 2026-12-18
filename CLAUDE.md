# Whale Watcher

A cute top-down, SNES-style browser game about working as a whale-watching naturalist on a
boat out of Anacortes, WA (Salish Sea). It is a Christmas gift for Sam, the main character.
Tone: warm, funny, **true to life**. That means real geography, real whale behavior and real
boat chores (puke, bathrooms, dumb questions, the captain's puns).

- Roadmap, design and art direction: [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md)
- Setup, controls, editing content, hand-drawn sprites: [README.md](README.md)

## Commands

```sh
npm run dev         # Vite dev server (port 8080, falls back if it's taken)
npm run build       # type-check + production build (run before every commit)
npm run verify      # headless-Chrome checks + screenshots in .shots/ (see below)
npm run verify -- closeups   # one check: playthrough | closeups | collisions | stutter | viewfinder
```

Dev URLs: `?scene=Boat`, `?scene=Photo&whaleId=J27`, `?scene=Identify&whaleId=T65A&quality=0.4`,
`?export=sam` (downloads the procedural sprite sheet as a drawing template). In dev builds
`window.__game` is the Phaser game.

## Stack & layout

Phaser 4 + TypeScript (strict, `noUnusedLocals`) + Vite. There is no test framework; `npm run verify` is the test suite.
- `src/scenes/`: Boot → Title → Boat (the world), with UI, Photo and Identify running as
  overlay scenes. Photo and Identify pause Boat.
- `src/art/`: all art is **generated in code** onto canvas textures. `pixelKit.ts` holds the
  helpers (seeded rng, Bayer dithering, speckle, outline), `pixelArt.ts` the tiles, characters
  and props, `whaleArt.ts` the side-view close-up whales and backdrops, and `handDrawn.ts` the
  manifest for optional PNG sprites.
- `src/data/`: content (whales, questions, puns, boat layout, map). Most game changes are data edits.

## Rules that are easy to break

**Rendering / walking stutter.** These were hard-won; changing any of them brings the stutter back:
- The world camera uses a **whole-number zoom** (`worldZoom()` in BoatScene).
- The camera is centered by hand in `POST_UPDATE` (`syncCamera`). Do **not** use `startFollow`.
- Arcade physics runs with `fixedStep: false`.
- The canvas uses `Scale.RESIZE` (1:1 with the window, never CSS-stretched).
- Scroll positions such as the sea's `tilePosition` are rounded.

**Overlay scenes** (UI, Photo, Identify, Title, Summary) lay out in a 960×540 design box and
call `fitToDesign(this)` from `src/ui/fit.ts`. Pointer input must use `pointer.worldX/worldY`,
not `x/y`.

**Pixel art style:** dithered, speckled, outlined, with no smooth gradients or anti-aliasing.
- The boat world uses `ART_SCALE` = 2 (32px tiles, 32×48 characters).
- Close-ups are painted at art resolution and shown at `setScale(CLOSEUP_PX)`, with positions
  snapped to that grid.
- Character sheets use frames `down0 down1 up0 up1 side0 side1`, with the side frames facing right.
- Whales in Photo and Identify are drawn from each whale's `FinFeatures`. Keep nicks and saddle
  patches readable on the small ID cards, since telling individuals apart is the whole mechanic.

**Accuracy & rights:**
- Every whale in `src/data/whales.ts` stays `verified: false` until someone checks it against a
  current ID guide. Never mark one verified yourself.
- Never copy ID-guide photos or other copyrighted images into the repo. Draw fins from the data.

## Workflow

- Run `npm run build` and `npm run verify` after changes, and **look at the screenshots** in
  `.shots/`. A plain `chrome --headless --screenshot` captures a single frame and never runs
  the game loop, so it can't verify anything.
- New checks go in `scripts/verify/checks.mjs` and get registered in `run.mjs`.
- **Pushing to `main` deploys** to GitHub Pages (https://quinn1652.github.io/whale-watcher/)
  through `.github/workflows/deploy.yml`. Commit or push only when asked. After a push, watch
  the deploy with `gh run watch`.
- The repo is **public**. Keep personal details (family, coworkers' real info) out of committed
  files; they belong in `CLAUDE.local.md`.
