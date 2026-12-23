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

| Action | Keys | Touchscreen |
|---|---|---|
| Walk | Arrow keys / WASD | Joystick (thumb down anywhere bottom-left) |
| Interact (talk, use binoculars, camera) | **E** or **Space** | Round button, bottom-right (it shows what it'll do) |
| Mop / scrub | **Hold E** | Hold the button |
| Dialogue choices | ↑/↓ then E (or click) | Tap a choice to highlight it, tap it again to choose |
| Full chart | **M** (or click the minimap) | Tap the minimap |
| Pause menu (resume, how to play, quit) | **P** or **Esc** (or the Menu button under the minimap) | The MENU button |
| Sound on/off (music + effects) | **N** (or click SOUND under the Menu button / on the title) | Tap SOUND |
| Lower binoculars | E or Esc | The button |
| Spot a blow | Click it | Tap it |
| Aim & shoot the camera | Mouse, click | Drag anywhere to aim, 📷 button to shoot |

**On a phone:** play in landscape. On Android the first tap goes fullscreen (the ⛶ button in
the top-left corner brings it back if you leave). iPhones don't let web pages go fullscreen, so
use Safari's **Share → Add to Home Screen** and start it from there. The touch controls only
appear on touchscreens.
To try it on a phone from your computer, run `npm run dev -- --host` and open the
"Network" URL it prints (phone and computer on the same Wi-Fi).

**How to play** on the title screen (or in the pause menu) walks through the whole game and
how points work. The trip lasts about 2 real minutes. When a guest shouts that they saw a splash,
run to the **binoculars at the bow**.

## Editing content (no game-programming needed)

Most of the "true to life" stuff lives in `src/data/`:

| File | What's in it |
|---|---|
| `whales.ts` | Photo-ID: every living orca and humpback can be photographed. Hand-tune a famous whale's fin, saddle patch or eye patch in `ROSTER`; everyone else's marks come from real measurements, the catalog's ID traits, or are generated |
| `finCards.ts` | Real fin and saddle measurements (numbers only) for ~100 Residents and Bigg's |
| `eyePatches.ts` | Real left-side eye patches of the Southern Residents (numbers only) |
| `catalog/` | Every whale from the regional ID guides: names, family tree, ID traits, behaviors (lone travelers, breachers...) and stories. Edit `biggs.ts`, `srkw.ts`, `humpbacks.ts` or `grays.ts` |
| `locations.ts` | Real places on the route, which species show up there, and other wildlife |
| `geo.ts` | The captain's route and the minimap islands |
| `boatLayout.ts` | The deck plan as an ASCII grid (`#` rail, `W` wall, `s` seat…) |
| `questions.ts` | Guest questions with good and bad answers |
| `puns.ts` | The captain's puns and Sam's comebacks |

Save the file and the browser reloads instantly.

## Adding hand-drawn sprites

Characters are generated in code until you swap in a hand-drawn sheet:

1. Run `npm run dev` and open `http://localhost:8080/?export=sam`. This downloads
   the current procedural `sam.png` as a template.
2. Draw over it in Aseprite (or any pixel editor), keeping the layout: **one row of
   six 32×48 frames** in the order `down0 down1 up0 up1 side0 side1` (192×48 total),
   with side frames facing right, a transparent background, and feet about 4px above the bottom.
3. Save it as `public/assets/sprites/sam.png`.
4. Register it in `src/art/handDrawn.ts`:
   ```ts
   export const HAND_DRAWN: Record<string, string> = { sam: 'assets/sprites/sam.png' };
   ```

The same steps work for `captain` and `guest0`–`guest23`.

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

### Map data

The chart is built from real OpenStreetMap coastline data. `npm run map:data` downloads it
(via the Overpass API), clips it to the map area, simplifies it and writes
`src/data/coastline.json`, which is committed — the game never downloads map data itself.
You only need to re-run it to change the map area (`BOUNDS` in `scripts/map/build-coastline.mjs`)
or to refresh the data. Tour stops live in `src/data/locations.ts`; the boat finds a water-only
path between them automatically. In game, press **M** on the boat for the full chart.

### Automated checks

`npm run verify` starts a dev server, drives the game in headless Chrome (playthrough, photo
close-ups, wall collisions, walking-stutter and viewfinder regressions) and saves screenshots
to `.shots/`. Run one check with `npm run verify -- closeups`. It needs Google Chrome installed
(set `CHROME_PATH` if it's not in `/Applications`).

## Tech

- [Phaser 4](https://phaser.io): 2D game framework (MIT)
- TypeScript + [Vite](https://vite.dev)
- [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) font via `@fontsource` (SIL Open Font License)
- Art is generated in code (`src/art/`): 32px tiles and 32×48 characters with clean banded shading (`pixelKit.ts`; set `GRAIN = true` there for the older noisy/dithered look). Characters can be replaced by hand-drawn PNGs (see above)

## Accuracy & credits

Whale IDs, places and facts are being checked against the Center for Whale
Research, [Orca Conservancy](https://www.orcaconservancy.org/meet-the-southern-residents),
[Our Wild Puget Sound](https://www.ourwildpugetsound.com/journal/meet-the-transient-orcas-biggs-killer-whales-of-puget-sound),
and Be Whale Wise. Reference photos are used for reference only and are not
redistributed. Fins are drawn from data.

**Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors**, available
under the [Open Database License](https://opendatacommons.org/licenses/odbl/). The coastline,
island names and marina position in `src/data/coastline.json` are derived from OSM (see
`npm run map:data`), and that file is shared under the ODbL as well.

Made with ❤️ for Sam.
