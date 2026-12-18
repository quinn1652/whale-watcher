# Whale Watcher 🐋

*A Day in the Life of Sam the Naturalist.* A cozy, top-down 16-bit browser game
about working on a whale-watching boat out of Anacortes, WA, in the Salish Sea.

Walk Sam around the boat, spot blows through the binoculars, photograph orcas
for photo-ID, answer guests' questions, mop up after seasick passengers, and
survive the captain's puns.

> Status: **playable skeleton** with placeholder art. See
> [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md) for the roadmap.

## Quick start

You need [Node.js](https://nodejs.org) 20+.

```bash
npm install      # once
npm run dev      # opens http://localhost:8080 with live reload
```

Other commands:

```bash
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build locally
```

## Deploying

Every push to `main` builds the game and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`) at
**https://quinn1652.github.io/whale-watcher/**. Watch progress in the repo's
**Actions** tab; a deploy takes about a minute.

One-time setup (already done if the site is live): repo **Settings → Pages →
Source: GitHub Actions**.

## How to play

| Action | Keys |
|---|---|
| Walk | Arrow keys / WASD |
| Interact (talk, use binoculars, camera) | **E** or **Space** |
| Mop / scrub | **Hold E** |
| Dialogue choices | ↑/↓ then E (or click) |
| Lower binoculars | E or Esc |
| Spot a blow / aim & shoot camera | Mouse |

The trip lasts about 2 real minutes. When a guest shouts that they saw a splash,
run to the **binoculars at the bow**.

## Editing content (no game-programming needed)

Most of the "true to life" stuff lives in `src/data/`:

| File | What's in it |
|---|---|
| `whales.ts` | The photo-ID catalog: each whale's ID, nickname, fin shape, nicks, saddle patch and a fun fact |
| `locations.ts` | Real places on the route, which species show up there, and other wildlife |
| `geo.ts` | The captain's route and the minimap islands |
| `boatLayout.ts` | The deck plan as an ASCII grid (`#` rail, `W` wall, `s` seat…) |
| `questions.ts` | Guest questions with good and bad answers |
| `puns.ts` | The captain's puns and Sam's comebacks |

Save the file and the browser reloads instantly.

## Dev shortcuts

Jump straight to a scene while developing:

- `http://localhost:8080/?scene=Boat`
- `http://localhost:8080/?scene=Photo&whaleId=J27`
- `http://localhost:8080/?scene=Identify&whaleId=T65A&quality=0.4`

In the browser console (dev only), `__game` is the Phaser game:

```js
const boat = __game.scene.getScene('Boat');
boat.startEncounter('srkw', 'port'); // whales alongside
boat.spawnPuke();                     // 🤢
boat.captainPun(true);                // PA pun
```

## Tech

- [Phaser 4](https://phaser.io): 2D game framework (MIT)
- TypeScript + [Vite](https://vite.dev)
- [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) font via `@fontsource` (SIL Open Font License)
- All current art is generated in code (`src/art/`) as a placeholder

## Accuracy & credits

Whale IDs, places and facts are being checked against the Center for Whale
Research, [Orca Conservancy](https://www.orcaconservancy.org/meet-the-southern-residents),
[Our Wild Puget Sound](https://www.ourwildpugetsound.com/journal/meet-the-transient-orcas-biggs-killer-whales-of-puget-sound),
and Be Whale Wise. Reference photos are used for reference only and are not
redistributed. Fins are drawn from data.

Made with ❤️ for Sam.
