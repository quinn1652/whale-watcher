# Whale Watcher — Development Plan

A cozy, top-down 16-bit game about a day on the job as **Sam**, a red-headed,
freckled whale-watching naturalist working out of Anacortes, WA. It's a
Christmas gift, so the bar is "delightful and *true to life*." The person
playing it is an expert naturalist and will notice any mistakes.

---

## 1. Vision

**Feel:** the top-down ¾ view of a classic SNES RPG. Chunky 16×16 tiles, little
walking avatars, dialogue boxes, a cozy chiptune soundtrack. You **walk Sam
around the boat** in real time while the trip plays out around you. There are no
separate menu-driven mini-games.

**Core loop (one trip ≈ a few real minutes):**

1. Board at Cap Santé Marina. The boat heads out along a real route through the islands (minimap, or **M** for the full chart).
2. While cruising, boat life happens *in the world*:
   - a guest gets seasick → find the puddle, **hold E** to mop
   - the head (bathroom) gets gross → go scrub it
   - guests pop a **?** bubble → walk over and answer (good naturalist answers make guests happy)
   - the captain comes over the PA with a pun → chuckle, groan, or **pun back**
3. Someone shouts that they saw a splash. Run to the **bow binoculars**. The camera
   zooms out over the sea; click the **blow** (not the whitecaps or crab-pot buoys).
4. Sam calls it in clock directions over the PA ("Whales at 2 o'clock!"). The captain
   slows down and the whales surface alongside.
5. Go to that rail and **raise the camera** (close-up overlay). Time the shutter for
   when the dorsal fin and saddle patch are up.
6. **Check the ID guide**: match your photo's fin nicks and saddle patch to the right whale.
7. Back at the dock you get a **trip report**: whales ID'd, guest happiness, captain morale.

**Design pillars**

- **True to life.** Real places, real species, real individuals, real rules (Be Whale Wise).
- **Affectionate humor.** The puke, the dumb questions and the puns are love letters to the job.
- **Readable in 2 minutes.** Someone who's never played a game should be fine.

---

## 2. Tech stack (and why not actual Flash)

Adobe Flash was discontinued in 2020 and browsers no longer run it. The modern
equivalent is **HTML5/JavaScript games that run in any browser**, which also means
she can play it from a link on her phone or laptop with nothing to install.

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** | JavaScript plus type checking. Catches typos before you run the game. |
| Engine | **[Phaser 4](https://phaser.io)** | The most popular 2D web game framework. Has tilemaps, sprites, animation, tweens, arcade physics, input, audio and camera zoom/follow. Huge community and examples. |
| Dev server / bundler | **[Vite](https://vite.dev)** | Instant reload while you edit; one command builds a static site. |
| Font | **Press Start 2P** (bundled via `@fontsource`, OFL license) | Instant SNES text vibe. |

### Alternatives considered

| Option | Verdict |
|---|---|
| **Godot 4** (GDScript, exports to web) | Great engine, with a real editor GUI and a strong top-down RPG workflow. Heavier web export (~30 MB) and a new editor to learn. A good pick if you want a "real" game engine long-term. |
| **RPG Maker MZ** ($80, exports to web) | Fastest route to "looks like an SNES RPG", but custom mechanics like photo timing and fin matching fight the tool. |
| **Kaplay** (formerly Kaboom.js) | Very beginner-friendly, but thinner tilemap/camera support for this style. |
| **PixiJS** | A renderer, not a game engine. You'd rebuild physics, input and scenes yourself. |

### Tools for content

- **Pixel art:** [Aseprite](https://www.aseprite.org) (~$20, the industry standard for sprites and animation), or free: [LibreSprite](https://libresprite.github.io) / [Piskel](https://www.piskelapp.com) (browser).
- **Maps:** [Tiled](https://www.mapeditor.org) (free). Phaser loads its JSON directly. For now the boat is an ASCII grid in `src/data/boatLayout.ts`; switch to Tiled when the boat gets an upper deck.
- **Sound effects:** [jsfxr](https://sfxr.me) / [ChipTone](https://sfbgames.itch.io/chiptone) (free, retro SFX in seconds).
- **Music:** [BeepBox](https://www.beepbox.co) (free chiptune composer in the browser).
- **Filler art:** [Kenney.nl](https://kenney.nl) (CC0, no attribution needed). The [LPC character generator](https://liberatedpixelcup.github.io/Universal-LPC-Spritesheet-Character-Generator/) has lots of customizable characters but is CC-BY-SA/GPL (attribution required, and the style is closer to 32px).

---

## 3. Architecture

```
src/
  main.ts               game config (pixel-art scaling, physics, scene order)
  config.ts             sizes, palette, fonts, scene keys
  scenes/
    BootScene.ts        load/generate assets (+ dev ?scene= shortcut)
    TitleScene.ts
    BoatScene.ts        ★ the game: walkable deck, sea, events, whales
    UIScene.ts          HUD, chartplotter minimap, prompts, dialogue boxes, binocular mask
    ChartScene.ts       full nautical chart overlay ([M])
    PhotoScene.ts       camera close-up overlay (side view of surfacing whale)
    IdentifyScene.ts    ID-guide overlay (match the fin)
    SummaryScene.ts     trip report
  art/
    pixelArt.ts         PLACEHOLDER tiles/characters/props, drawn in code
    whaleArt.ts         pixel-art side-view whales (from each whale's data) + photo backdrops
  data/                 ← most content edits happen here
    boatLayout.ts       ASCII deck plan
    whales.ts           photo-ID: ID marks (fin, saddle, eye patch, fluke) for every living orca/humpback
    catalog/            every whale in the ID guides: family, traits, behaviors, stories
    locations.ts        real places + sighting odds + wildlife
    geo.ts              trip route: water-only paths between stops
    coastline.json      real coastline + island names from OpenStreetMap (npm run map:data)
    mapLabels.ts        which islands / waters / towns get labels on the chart
    questions.ts        guest questions & answers
    puns.ts             captain puns + Sam comebacks
  state/GameState.ts    score, meters, clock, photos, log
```

**Key ideas**

- **Data-driven content.** Adding a whale, question, pun or location means editing a data file, not game logic.
- **Placeholder art is generated in code** (`pixelArt.ts`) so the game always runs. Real PNG spritesheets can replace it one texture at a time by loading them in `BootScene` under the same key.
- **Scenes as layers.** `BoatScene` is the world, `UIScene` sits on top, and Photo/Identify are overlays that pause the boat.
- **Dev shortcuts:** `?scene=Boat`, `?scene=Photo&whaleId=J27`, `?scene=Identify&whaleId=T65A&quality=0.4`. In the browser console, `__game.scene.getScene('Boat')` lets you trigger anything, e.g. `.startEncounter('srkw','port')`, `.spawnPuke()`, `.captainPun(true)`.

---

## 4. Status

### Done (skeleton)
- Walkable catamaran deck with collisions, ¾-view tiles, Y-sorted characters
- Scrolling sea + wake; boat slows during encounters
- Trip clock, route along real coordinates, HUD minimap
- Interaction system (press or hold E), stacked toasts, RPG dialogue with choices
- Events: seasick guest, dirty head, guest questions, captain PA puns
- Binocular spotting (zoom out, click blow vs. decoys), clock-direction callout
- Whale encounter alongside the boat; camera at the rail → photo overlay → ID guide
- Trip report

### Not done yet
Everything below. See the milestones.

---

## 5. Milestones

> **Today is Dec 17. Christmas is in 8 days.** Scope hard. A small, polished,
> accurate game beats a big buggy one. Anything not in the Christmas MVP can
> become "version 2", and a new update later is a gift too.

### M1 — Christmas MVP (Dec 17 → Dec 23)

Must-haves, in priority order:

1. **Fact-check pass** (see §6). Every whale in `whales.ts` is current and alive, and every fact is right. *Highest priority:* an expert will notice errors before anything else.
2. **Sam sprite.** Hand-pixel a proper 32×48 Sam sheet over the exported template (`?export=sam`): red hair, freckles, company jacket, maybe binoculars around her neck.
3. **Boat layout pass.** Redraw `BOAT_LAYOUT` from photos of the real boat (seats, snack bar, heads, bow, stern, stairs).
4. **Tune the fun.** Event frequency, trip length (`MS_PER_GAME_MINUTE`), how often whales appear. Make sure every trip has at least one encounter.
5. **Real content.** Ask coworkers for the actual questions guests ask, the captain's real puns, and Sam's catchphrases.
6. **Sound.** Shutter click, blow "pfff", PA ding-dong, mop squeak, one looping chiptune track. Add a mute button.
7. **Title / ending polish.** A dedication screen ("Merry Christmas, Sam! ❤️").
8. **Deploy** (see §8) and test on her likely device. Phone needs touch controls (see M2), so if she'll play on a phone, move touch controls into the MVP.

Cut from the MVP if short on time: upper deck, coworker characters, more species art.

### M2 — Polish (January)
- Touch controls: tap-to-walk, on-screen interact button
- ~~Humpback fluke-ID shots~~ done Dec 20, along with eye-patch IDs from spy-hops, left-side saddle shapes, and every living orca and humpback being identifiable. Real fins, saddles and eye patches followed the same day (see §6)
- Species step in the ID flow: "Resident or Bigg's?" before choosing the individual
- Passengers react: rush to the rail on a sighting, cheer, take phone photos
- Weather and sea state: fog limits binocular range, swells in the Strait of Juan de Fuca mean more puke
- Be Whale Wise mechanic: the captain asks "are we at a legal distance?"; too close costs points
- ~~Real coastline minimap~~ done: OSM coastline, water-only routing, full chart on [M]. Next: US/Canada border line (OSM admin boundary), tap stops for info, sightings from other boats on the chart
- Save best scores (localStorage)

### M3 — The full crew (spring)
- **Coworkers as characters** (ask them first!): the captain, deckhands, other naturalists, each with their own sprite and dialogue
- Upper deck + wheelhouse reachable by stairs (Tiled map with two floors)
- Multiple trip types or seasons: spring gray whales, summer Residents, fall humpbacks
- Wildlife besides whales: Steller sea lions on Whale Rocks, tufted puffins at Smith Island, bald eagles, Dall's porpoise bow-riding (a "point it out over the PA" mechanic)
- Radio chatter with other boats sharing sightings, which changes the captain's route
- Career mode: multiple days, unlock a better camera or binoculars, a "Naturalist of the Year" ending

---

## 6. Authenticity checklist

Everything here is **placeholder until verified.** Since it's a surprise, verify
with coworkers, the company's own materials, or the primary sources below, not
with Sam.

### Sources
- **Southern Residents:** Center for Whale Research (official annual census), [Orca Conservancy — Meet the Southern Residents](https://www.orcaconservancy.org/meet-the-southern-residents)
- **Bigg's / transients:** [Our Wild Puget Sound — Meet the Transient Orcas](https://www.ourwildpugetsound.com/journal/meet-the-transient-orcas-biggs-killer-whales-of-puget-sound)
- **Humpbacks:** Happywhale, Pacific Whale Watch Association (PWWA)
- **Regulations:** Be Whale Wise, WA Dept. of Fish & Wildlife (commercial whale-watching rules)

### To verify
- [ ] Each whale in `src/data/whales.ts`: ID, nickname, sex, birth year, pod/matriline, **still alive**, and that the fun fact is accurate
- [ ] The catalog (`src/data/catalog/`) was transcribed Dec 17, 2026 from Orca Conservancy and Our Wild Puget Sound. Spot-check the roster whales' entries and the behavior tags. Known guide conflicts are noted in the entries (J56 and L86 birth years; whose 2022 and 2025 humpback calves belong to Big Mama)
  - Dec 20 pass (web sources, not yet confirmed by a person): the 2026 CWR census found no adult or juvenile Resident deaths, so every Resident on the roster was alive as of July 1, 2026. The catalog was updated for J64 (died), K47 (K43's), L129 (died) and L130 (L91's). The roster facts for J35, J26, J27, L87, T137A, T63 and T65A match their sources, including the Sept 12, 2021 K/L Pod run-in with the T65As/T65Bs and Jack's June 1, 2025 breaching off an Anacortes boat. Still to check by a person: the L32 death year (2005, from a fan wiki), Bigg's statuses after Sept 2026, and the fin shapes
- [ ] Fin shapes and ID marks. Dec 20: fins and saddles of ~100 whales (nearly all Residents; the T18/T19s, T36Bs, T46s, T65As, T99s, T123s, T137s) are measured from the Orca Conservancy matriline illustrations (`finCards.ts`), and every Resident's left eye patch is transcribed from its 2026 eye-patch guide (`eyePatches.ts`). Still generated: most Bigg's fins (their saddles borrow real shapes), Bigg's eye patches, humpback flukes, and fine nicks the illustrations don't show (K37's ragged trailing edge). Have a naturalist eyeball `.shots/fincards/` and the `idmarks` galleries
- [ ] Location sighting odds in `locations.ts` (ask a naturalist where each species actually turns up)
- [ ] Place coordinates and the default route (`geo.ts`). Is this a realistic trip from Anacortes?
- [ ] Current **vessel distance rules**. WA law changed for Southern Residents (a 1,000-yard buffer took effect in 2025); confirm current numbers for all orcas and other whales before showing any in-game
- [ ] Boat details: layout, capacity, where the heads and snack bar are, typical trip length
- [ ] Guest Q&A answers (`questions.ts`) are scientifically correct
- [ ] Species facts: Residents eat fish (mostly Chinook); Bigg's eat marine mammals; orcas are the largest dolphins

### Art & photo rights
The ID-guide photos on the sites above are **copyrighted** by their photographers
and organizations. Don't copy them into the game. Instead:

1. **Use them as reference only** (the approach the skeleton already takes): each fin is drawn from numbers in `whales.ts`, tuned by eye to match the reference photos.
2. Or **hand-trace** fins into your own pixel art, which is fine as your own drawing.
3. If you ever want real photos, **ask permission** (and credit them). Many orgs say yes to a sweet, non-commercial project like this.

The same goes for coworkers: ask before putting anyone's likeness or name in.

---

## 7. Art direction

The look is higher-res sprite art with clean, banded shading (inspired by a
friend's paragliding sim). It comes from a **hybrid** pipeline: textures, tiles,
sea and props are procedural; key characters can be hand-drawn.

- **Resolution:** 32×32 tiles, 32×48 characters, rendered at 1.5× zoom. `ART_SCALE` in `config.ts` controls the pixel density; world-space numbers in `BoatScene` scale with it.
- **Texture rules** (see `src/art/pixelKit.ts`):
  - surfaces are flat fills with drawn details (planks, grout, scuffs); no per-pixel noise.
    The original speckle/dither look is still available with `GRAIN = true` in `pixelKit.ts`,
    but it made whale ID harder.
  - gradients and shading step through a color ramp in **clean bands** (`gradient`, `ditherEllipse`, `shadedRect`; `blendRamp` for finer bands), never smooth blends
  - sprites get a **1px dark outline** (`outline`) so they read on busy textures
  - shade ramps (`ramp`) shift toward blue in the shadows and warm in the highlights
  - everything is **seeded** (`rng`), so textures are identical on every load
- **Palette:** cool Salish Sea blues and greens, white boat, high-contrast orcas.
- **¾ view rules:** walls show a light top cap and a darker face; characters show their front, back or side (side flips for left); everything casts a soft shadow.
- **Sam:** red hair, freckles, company jacket (check the real color/logo), maybe binoculars or a camera. **She's the priority for a hand-drawn sheet** (see the README, "Adding hand-drawn sprites").
- **Whales in the world:** seen from above, with a surfacing (fade in) and diving (fade out) cycle and blows. **Close-up (photo/ID):** side view, fin-focused, in the same banded pixel style (2 design px per art px, like the boat world). The whale is rasterized per pixel from its `FinFeatures` data, so nicks, hook, tip shape and saddle stay distinct per individual; sky, islands, sea and splash are painted procedurally too.

---

## 8. Deployment & delivery

`npm run build` produces a static `dist/` folder. Host it free on:

- **GitHub Pages.** Push and enable Pages, which gives a URL like `https://<user>.github.io/whale-watcher`. Note the repo (or at least the site) is public.
- **itch.io.** Upload `dist/` as a zipped HTML game. It can be **private or password-protected** (good for a surprise).
- **Netlify / Cloudflare Pages.** Drag-and-drop the `dist/` folder.

Gift ideas: print a **QR code** to the game inside a Christmas card, or make it
installable on her phone's home screen (add a web manifest and turn it into a PWA, an
M2 item).

---

## 9. Content wishlist (collect from coworkers)

- The 10 questions guests ask most (and the weirdest ever)
- The captain's actual puns and catchphrases
- Sam's PA lines and catchphrases
- Inside jokes and boat lore: famous puke incidents, a resident seal, a favorite whale
- Photos of the boat: deck, cabin, heads, snack bar, wheelhouse, from above if possible
- Crew list for future characters (with their OK)
