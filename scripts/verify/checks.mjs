// Individual checks. Each takes (browser, baseUrl), saves screenshots to .shots/,
// and records failures via check(). Add new checks here and register them in run.mjs.

import path from 'node:path';
import { OUT, check, openPage, shot, sleep } from './lib.mjs';

const TILE = 32; // keep in sync with src/config.ts (16 * ART_SCALE)

/** Full playthrough: ID guide, walking, events, binoculars, encounter, pun dialog, camera. */
export async function playthrough(browser, base) {
  let page = await openPage(browser, base, '?scene=Identify&whaleId=J26&quality=0.8');
  await sleep(1500);
  await shot(page, 'identify');
  await page.mouse.click(540, 170);
  await sleep(400);
  await shot(page, 'identify-answer');
  await page.close();

  page = await openPage(browser, base, '?scene=Boat');
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${fn} })()`);
  const hold = async (key, ms) => { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); };
  await sleep(1500);
  await hold('ArrowLeft', 900);
  await hold('ArrowUp', 400);
  await shot(page, 'boat-walk');

  // Sam's camera with the telephoto lens, front and side, up close.
  const zoom = await boat(`return b.cameras.main.zoom;`);
  for (const f of ['down0', 'side0']) {
    await boat(`b.facing = '${f.slice(0, -1)}'; b.sam.anims.stop(); b.sam.setFlipX(false).setFrame('${f}'); b.cameras.main.setZoom(8);`);
    await sleep(150);
    await shot(page, `sam-camera-${f}`);
  }
  await boat(`b.cameras.main.setZoom(${zoom});`);

  await boat(`b.spawnPuke(); b.guestAsks(); b.dirtyHead();`);
  await sleep(800);
  await shot(page, 'boat-events');

  await boat(`b.sam.setPosition(41*${TILE}+16, 6*${TILE}+28); b.whalesOut = { species: 'srkw', expiresAt: 999 };`);
  await sleep(300);
  await page.keyboard.press('e');
  await sleep(2500);
  await shot(page, 'binoculars');
  await page.keyboard.press('Escape');
  await sleep(800);

  await boat(`b.sam.setPosition(20*${TILE}+16, 1*${TILE}+28); b.startEncounter('srkw', 'port');`);
  await sleep(3500);
  await shot(page, 'encounter');
  await boat(`b.captainPun(true);`);
  await sleep(600);
  await shot(page, 'pun-dialog');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await sleep(500);
  await shot(page, 'pun-comeback');
  await page.keyboard.press('Enter'); await sleep(300);
  await page.keyboard.press('Enter'); await sleep(400);

  // Random seasick guests can leave a puddle by Sam, which would make [E] mop instead.
  await boat(`b.messes.forEach((m) => m.destroy()); b.messes = [];`);
  await sleep(100);
  await page.keyboard.press('e');
  await sleep(2500);
  const photoActive = await page.evaluate(`window.__game.scene.isActive('Photo')`);
  check(photoActive, 'camera at the rail opens the Photo overlay');
  await shot(page, 'camera');
  await page.close();
}

/** Photo close-up at the top of a surfacing, plus ID screens for good/bad photos and a humpback. */
export async function closeups(browser, base) {
  let page = await openPage(browser, base, '?scene=Photo&whaleId=J26');
  let peak = 0;
  for (let i = 0; i < 60 && peak < 0.98; i++) {
    await sleep(100);
    peak = await page.evaluate(`window.__game?.scene.getScene('Photo')?.exposure ?? 0`);
  }
  check(peak >= 0.98, `whale reaches full surfacing (exposure ${peak.toFixed(2)})`);
  await shot(page, 'photo-peak');
  await page.close();

  // Bad photos look like real bad photos: sunk by timing, cut off by aim, blocky from distance.
  for (const [id, q, view] of [['J26', 0.9], ['T65A', 0.3], ['BCY0324', 0.95], ['J27', 0.25, 'eye'], ['BCY0324', 0.4, 'fluke'], ['J26', 0.05]]) {
    page = await openPage(browser, base, `?scene=Identify&whaleId=${id}&quality=${q}${view ? `&view=${view}` : ''}`);
    await sleep(1200);
    await shot(page, `id-${id}-${q}${view ? `-${view}` : ''}`);
    await page.close();
  }
}

/** Sam must stop exactly at walls (physics bodies line up with tiles). */
export async function collisions(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const pos = () => page.evaluate(`(() => { const s = window.__game.scene.getScene('Boat').sam; return [Math.round(s.body.left), Math.round(s.body.top)]; })()`); // physics body edges
  // Down the port aisle, aft: the wall of the port head stops her.
  await page.evaluate(`window.__game.scene.getScene('Boat').sam.setPosition(20 * ${TILE} + 16, 4 * ${TILE} + 28)`);
  await page.keyboard.down('ArrowLeft'); await sleep(2500); await page.keyboard.up('ArrowLeft');
  const [x] = await pos();
  check(Math.abs(x - 10 * TILE) <= 2, `walking aft down the aisle stops at the head's wall (body left=${x}, expected ≈${10 * TILE})`);
  await page.keyboard.down('ArrowUp'); await sleep(1500); await page.keyboard.up('ArrowUp');
  const [, y] = await pos();
  check(Math.abs(y - 3 * TILE) <= 2, `walking up stops at the cabin wall (body top=${y}, expected ≈${3 * TILE})`);
  // Up at the bow, the tapered railing stops her short of the sea.
  await page.evaluate(`window.__game.scene.getScene('Boat').sam.setPosition(40 * ${TILE} + 16, 6 * ${TILE} + 28)`);
  await page.keyboard.down('ArrowUp'); await sleep(1500); await page.keyboard.up('ArrowUp');
  const [, yb] = await pos();
  check(Math.abs(yb - 3 * TILE) <= 2, `at the bow, the railing narrows (body top=${yb}, expected ≈${3 * TILE})`);
  await shot(page, 'boat-bow');
  await page.close();
}

/**
 * Walking-stutter regression: on a MacBook-size retina viewport, Sam's on-screen position
 * relative to the camera must stay constant while walking, and the zoom must be a whole number.
 */
export async function stutter(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat', { width: 1512, height: 850, deviceScaleFactor: 2 });
  await sleep(1500);
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('Boat');
    window.__log = [];
    s.events.on('postupdate', () => window.__log.push([s.sam.x, s.cameras.main.scrollX]));
  });
  await page.keyboard.down('ArrowDown'); await sleep(300); await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowRight'); await sleep(1200); await page.keyboard.up('ArrowRight');
  const log = await page.evaluate(() => window.__log.slice(25, 85));
  const zoom = await page.evaluate(() => window.__game.scene.getScene('Boat').cameras.main.zoom);
  check(Number.isInteger(zoom), `world camera zoom is a whole number (${zoom})`);
  const offsets = new Set(log.map(([x, sx]) => ((x - sx) * zoom).toFixed(2)));
  check(offsets.size === 1, `Sam stays fixed on screen while walking (${offsets.size} distinct offsets)`);
  await shot(page, 'macbook-boat');
  await page.close();
}

/** Mouse → viewfinder mapping must survive the design-box zoom on a big screen. */
export async function viewfinder(browser, base) {
  const page = await openPage(browser, base, '?scene=Photo&whaleId=J27', { width: 1512, height: 850, deviceScaleFactor: 2 });
  await sleep(1200);
  await page.mouse.move(756, 425);
  await sleep(200);
  const [vx, vy] = await page.evaluate(() => {
    const v = window.__game.scene.getScene('Photo').viewfinder;
    return [Math.round(v.x), Math.round(v.y)];
  });
  check(Math.abs(vx - 480) <= 2 && Math.abs(vy - 270) <= 2, `viewfinder follows the mouse (${vx},${vy}, expected 480,270)`);
  await shot(page, 'macbook-photo');
  await page.close();
}

/** Real chart: the route starts at the marina, never crosses land, and the chart/minimap render. */
export async function map(browser, base) {
  let page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const r = await page.evaluate(() => {
    const m = window.__map;
    const route = window.__game.scene.getScene('Boat') && m.DEFAULT_ROUTE;
    const path = m.routePath(route);
    const marina = m.getLocation('anacortes');
    const start = m.fromChart(path.pts[0]);
    const kmFromMarina = Math.hypot((start.lat - marina.lat) * 111.32, (start.lon - marina.lon) * 73.8);
    let onLand = 0;
    for (let f = 0; f <= 1; f += 0.0005) if (!m.isWater(m.routePosition(route, f).chart)) onLand++;
    const stopsOnLand = path.stops.filter((s) => !m.isWater(m.toChart(s.lat, s.lon))).map((s) => s.key);
    return { totalKm: path.totalKm, kmFromMarina, onLand, stopsOnLand, pts: path.pts.length };
  });
  check(r.kmFromMarina < 0.5, `route starts at Cap Sante Marina (${r.kmFromMarina.toFixed(2)} km away)`);
  check(r.onLand === 0, `boat never crosses land along the route (${r.onLand} of 2001 samples on land)`);
  check(r.totalKm > 60 && r.totalKm < 200, `route length is plausible (${r.totalKm.toFixed(1)} km, ${r.pts} points)`);
  if (r.stopsOnLand.length) console.log(`  note: stops that snap to nearby water: ${r.stopsOnLand.join(', ')}`);
  await shot(page, 'map-minimap');
  // mid-trip minimap
  await page.evaluate(() => { window.__game.scene.getScene('Boat'); });
  await page.keyboard.press('m');
  await sleep(800);
  check(await page.evaluate(`window.__game.scene.isActive('Chart')`), '[M] opens the full chart');
  await shot(page, 'map-chart');
  await page.keyboard.press('m');
  await sleep(400);
  check(await page.evaluate(`!window.__game.scene.isActive('Chart') && !window.__game.scene.isPaused('Boat')`), '[M] closes the chart and resumes the boat');
  await page.close();
}

/** Dialog choices that wrap onto several lines must not overlap each other or spill out of the box. */
export async function dialog(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const r = await page.evaluate(() => {
    const ui = window.__game.scene.getScene('UI');
    const before = new Set(ui.children.list);
    ui.dialog(
      [{ speaker: 'Influencer filming a reel', text: 'When do they turn the whales on?' }],
      [
        "They're wild animals — we never know exactly when they'll surface. That's the magic!",
        'Right after the commercial break.',
        'A deliberately very long third answer that keeps going and going so it wraps onto more than one line in the dialog box.',
      ],
    );
    const texts = ui.children.list.filter((o) => !before.has(o) && o.type === 'Text');
    const choices = texts.filter((t) => t.style.fontSize === '11px' && t.text !== '▶');
    const boxes = choices.map((t) => ({ top: t.y, bottom: t.y + t.height, lines: t.height > 20 }));
    const overlaps = boxes.slice(1).filter((b, i) => b.top < boxes[i].bottom).length;
    return { n: choices.length, overlaps, wrapped: boxes.filter((b) => b.lines).length, lastBottom: Math.max(...boxes.map((b) => b.bottom)) };
  });
  check(r.n === 3, `dialog shows all 3 choices (${r.n})`);
  check(r.wrapped >= 1, `test covers wrapped choices (${r.wrapped} wrap)`);
  check(r.overlaps === 0, `wrapped choices don't overlap (${r.overlaps} overlaps)`);
  check(r.lastBottom <= 540 - 14, `choices stay inside the dialog box (last bottom ${Math.round(r.lastBottom)})`);
  await sleep(300);
  await shot(page, 'dialog-wrapped-choices');
  await page.close();

  // One dialog at a time. "Pun back!" opens Sam's comeback right as the pun closes; the pun's
  // delayed "not busy" used to fire under the comeback, so talking to the captain again
  // stacked a second dialog on top of it.
  const p2 = await openPage(browser, base, '?scene=Boat');
  const boat = (fn) => p2.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); const ui = window.__game.scene.getScene('UI'); ${fn} })()`);
  // Open dialogs = their full-width click zones; visible dialog text by content.
  const state = () => boat(`return {
    open: ui.children.list.filter((o) => o.type === 'Zone' && o.input && o.width === 920).length,
    busy: ui.busy,
    texts: (function all(list) { return list.flatMap((o) => o.type === 'Container' ? all(o.list) : o.type === 'Text' && o.visible ? [o.text] : []); })(ui.children.list),
  };`);
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {}; b.sam.setPosition(b.captain.x, b.captain.y + 10);`);
  await sleep(200);
  await p2.keyboard.press('e'); // chat with the captain
  await sleep(500);
  await p2.keyboard.press('ArrowDown'); await p2.keyboard.press('ArrowDown');
  await p2.keyboard.press('Enter'); // "Pun back!"
  await sleep(450); // well past the old 150 ms "not busy" timer
  const comeback = await state();
  await p2.keyboard.press('e'); // impatient: talk to the captain again
  await sleep(300);
  const again = await state();
  // (E just moves the comeback on to the captain's reply instead of starting a new pun, which
  // would bring back the "Pun back!" choice.)
  const reply = again.texts.includes('TYSON') && !again.texts.includes('Pun back!');
  check(comeback.busy && comeback.open === 1 && comeback.texts.includes('SAM') && again.open === 1 && reply,
    `a "Pun back!" comeback keeps the UI busy; E moves it on instead of stacking a new dialog (${JSON.stringify({ busy: comeback.busy, open: [comeback.open, again.open], reply })})`);
  // Finish the comeback; then the UI frees up.
  await p2.keyboard.press('Enter'); await sleep(400);
  const done = await state();
  check(done.open === 0 && !done.busy, `after the last line the UI is free again (${JSON.stringify({ open: done.open, busy: done.busy })})`);

  // Punning back earns a sass star, but only once per cooldown.
  const gs = () => p2.evaluate(async () => { const { GameState } = await import('/src/state/GameState.ts'); return { stars: GameState.stars, minutes: GameState.minutes }; });
  const punBack = async () => {
    await p2.keyboard.press('e'); await sleep(500);
    await p2.keyboard.press('ArrowDown'); await p2.keyboard.press('ArrowDown');
    await p2.keyboard.press('Enter'); await sleep(450); // Sam's comeback
    await p2.keyboard.press('Enter'); await sleep(300); // the captain's reply
    const reply = await state();
    await p2.keyboard.press('Enter'); await sleep(400);
    return reply.texts.some((t) => t.includes('sass star'));
  };
  const first = await gs();
  const soon = await punBack();
  const afterSoon = await gs();
  await p2.evaluate(async () => { const { GameState } = await import('/src/state/GameState.ts'); GameState.minutes += 45; });
  const later = await punBack();
  const afterLater = await gs();
  check(first.stars === 1 && !soon && afterSoon.stars === 1 && later && afterLater.stars === 2,
    `punning back earns a sass star, then not again until the cooldown is over (${JSON.stringify({ stars: [first.stars, afterSoon.stars, afterLater.stars], shown: [soon, later] })})`);

  // A dialog opened while another is up replaces it: its text is cleared, never two boxes.
  await boat(`ui.dialog([{ speaker: 'OLD SPEAKER', text: 'old conversation text' }], ['old choice A', 'old choice B']); ui.dialog([{ speaker: 'NEW SPEAKER', text: 'new text' }]); return null;`);
  await sleep(300);
  const swapped = await state();
  check(swapped.open === 1 && !swapped.texts.some((t) => t.startsWith('old')) && swapped.texts.includes('NEW SPEAKER'),
    `a new dialog replaces the open one and clears its text (${JSON.stringify({ open: swapped.open, old: swapped.texts.filter((t) => t.startsWith('old') || t === 'OLD SPEAKER') })})`);
  // …and a pop-up too.
  await p2.keyboard.press('Enter'); await sleep(400);
  await boat(`ui.popup('OLD POPUP', 'old popup text', ['yes', 'no']); ui.dialog([{ speaker: 'AFTER POPUP', text: 'hi' }]); return null;`);
  await sleep(300);
  const afterPopup = await state();
  check(!afterPopup.texts.includes('OLD POPUP') && afterPopup.open === 1, `a dialog replaces an open pop-up (${JSON.stringify({ popupGone: !afterPopup.texts.includes('OLD POPUP'), open: afterPopup.open })})`);
  await shot(p2, 'dialog-single');
  await p2.close();
}

/**
 * Whale catalog: data sanity, roster ↔ catalog links, family-sized encounters, and Jack
 * (T137A) showing up alone and breaching by the rail.
 */
export async function catalog(browser, base) {
  let page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const r = await page.evaluate(() => {
    const c = window.__catalog;
    const jack = c.findWhale('T137A');
    return {
      problems: c.catalogProblems(),
      total: c.CATALOG.length,
      living: { srkw: c.CATALOG.filter((w) => w.species === 'srkw' && c.isAlive(w)).length },
      rosterLinked: c.WHALES.every((w) => w.catalog && w.fact),
      t2c: c.findWhale('T2C')?.id,
      bigMama: c.findWhale('BCY0324')?.names[0],
      j35kids: c.children('J35').map((w) => w.id),
      jack: jack && { solo: jack.behaviors.includes('solo'), showoff: jack.behaviors.includes('boat-showoff'), mom: jack.mother, companions: c.travelCompanions('T137A').length },
    };
  });
  check(r.problems.length === 0, `catalog has no data problems${r.problems.length ? `: ${r.problems.slice(0, 5).join('; ')}` : ''}`);
  check(r.total > 400, `catalog is populated (${r.total} whales)`);
  check(r.living.srkw === 77, `living Southern Residents match the guide roster of 77 (${r.living.srkw})`);
  check(r.rosterLinked, 'every photo-ID roster whale links to a catalog entry with a fact');
  check(r.t2c === 'T002C' && r.bigMama === 'Big Mama', `spoken IDs and alt IDs resolve (T2C → ${r.t2c}, BCY0324 → ${r.bigMama})`);
  check(r.j35kids.includes('J47') && r.j35kids.includes('J65'), `family links work (J35's calves: ${r.j35kids.join(', ')})`);
  check(r.jack?.solo && r.jack?.showoff && r.jack?.mom === 'T137' && r.jack?.companions === 0, `Jack is a solo show-off, son of T137 (${JSON.stringify(r.jack)})`);

  // Jack shows up alone at the rail and breaches.
  await page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); b.sam.setPosition(20*${TILE}+16, 1*${TILE}+28); b.startEncounter('biggs', 'port', 'T137A'); })()`);
  await sleep(2950);
  await shot(page, 'jack-breach');
  const e = await page.evaluate(`(() => { const e = window.__game.scene.getScene('Boat').encounter; return { n: e.sprites.length, id: e.whale.id, breaching: !!e.breachTimer }; })()`);
  check(e.n === 1 && e.id === 'T137A' && e.breaching, `Jack's encounter is one whale with breaches scheduled (${JSON.stringify(e)})`);
  // A matriline arrives together.
  await page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); b.endEncounter(); b.startEncounter('srkw', 'port', 'J35'); })()`);
  const n = await page.evaluate(`window.__game.scene.getScene('Boat').encounter.sprites.length`);
  check(n === 6, `J35's family (J17s, 7 living) arrives as a capped group of 6 (${n})`);
  await page.close();

  page = await openPage(browser, base, '?scene=Identify&whaleId=T137A&quality=0.9');
  const idScene = (fn) => page.evaluate(`(() => { const s = window.__game.scene.getScene('Identify'); ${fn} })()`);
  for (let i = 0; i < 40 && (await idScene('return s?.stage;')) !== 'ecotype'; i++) await sleep(150);
  await idScene(`s.answerEcotype('biggs'); s.countStep(); s.guessFamily(s.whale.catalog.group); s.roulette();`);
  for (let i = 0; i < 40 && (await idScene('return s.stage;')) !== 'whale'; i++) await sleep(150);
  // Pick the card that is Jack and check the reveal mentions his mother.
  const ok = await idScene(`const jack = window.__catalog.getWhale('T137A'); s.reveal(jack, jack, 'side');
    return s.children.list.some((o) => o.type === 'Text' && /Mom: T137 "Loon"/.test(o.text) && /Jack/.test(o.text));`);
  check(ok, 'ID reveal for Jack shows his fact and his mom');
  await sleep(300);
  await shot(page, 'id-jack-reveal');
  await page.close();
}

/**
 * Photo close-up: a family surfaces at different distances, special behaviors (breach,
 * spy-hop, hunting, lunge) render, and location wildlife shows up.
 */
export async function photo(browser, base) {
  const scene = (fn) => `(() => { const s = window.__game.scene.getScene('Photo'); ${fn} })()`;
  let page = await openPage(browser, base, '?scene=Photo&whaleId=J35');
  await page.evaluate(`window.__game.scene.getScene('Photo')`);
  await sleep(2600);
  const g = await page.evaluate(scene(`return { n: s.whales.length, waters: [...new Set(s.whales.map((w) => w.water))].length, up: s.whales.filter((w) => w.mode !== 'under').length, maxScale: Math.max(...s.whales.map((w) => w.scale)) };`));
  check(g.n >= 3, `J35 surfaces with her family (${g.n} whales)`);
  check(g.waters >= 2, `whales are at different distances (${g.waters} water lines)`);
  check(g.up >= 2, `several whales surface together (${g.up} up)`);
  check(g.maxScale <= 0.75, `whales are smaller than the old full-size close-up (max scale ${g.maxScale})`);
  await shot(page, 'photo-group');

  await page.evaluate(scene(`const w = s.whales.find((w) => w.mode === 'under') ?? s.whales[1]; w.mode = 'under'; w.c > 0; s.surface(w, 'breach');`));
  await sleep(800);
  const plain = await page.evaluate(scene(`return s.whales.filter((w) => w.mode === 'breach').map((w) => w.img.texture.key);`));
  check(plain.length > 0 && plain.every((k) => !k.endsWith('-floyd')), `other whales breach without one (${plain.join(', ')})`);
  await shot(page, 'photo-breach');
  await page.evaluate(scene(`const w = s.whales.filter((w) => w.mode === 'under').sort((a, b) => b.c - a.c)[0] ?? s.whales[0]; w.mode = 'under'; s.surface(w, 'spyhop');`));
  await sleep(1600);
  await shot(page, 'photo-spyhop');
  await page.close();

  // Jack breaches with a Pink Floyd; nobody else does.
  page = await openPage(browser, base, '?scene=Photo&whaleId=T137A');
  await sleep(500);
  await page.evaluate(scene(`const w = s.whales[0]; w.mode = 'under'; s.surface(w, 'breach');`));
  await sleep(700);
  const jack = await page.evaluate(scene(`const w = s.whales[0]; return { key: w.img.texture.key, x: w.img.x, y: w.img.y };`));
  check(jack.key.endsWith('-floyd'), `Jack breaches with his Pink Floyd (${jack.key})`);
  await shot(page, 'photo-jack-floyd');
  await page.mouse.move(jack.x, jack.y);
  await page.mouse.click(jack.x, jack.y);
  await sleep(200);
  const log = await page.evaluate(`window.__game.scene.getScene('Photo').whales[0].bonusTaken`);
  check(log, 'a shot of it counts as a behavior shot');
  await shot(page, 'photo-jack-floyd-shot');
  await page.close();

  // Bigg's hunt (seal) at a spot with seals and eagles.
  page = await openPage(browser, base, '?scene=Photo&whaleId=T65A');
  await sleep(500);
  await page.evaluate(scene(`s.whales.forEach((w) => { w.mode = 'under'; w.img.setVisible(false); }); s.hunt();`));
  await sleep(1800);
  const h = await page.evaluate(scene(`return { prey: s.critters.find((c) => ['seal', 'sealion', 'porpoise'].includes(c.kind))?.kind ?? null, quick: s.whales.filter((w) => w.mode === 'quick').length };`));
  check(!!h.prey && h.quick >= 1, `Bigg's hunt: the prey flees and the family makes quick surfacings (${JSON.stringify(h)})`);
  await page.close();

  // Each kind of prey, start to finish: tail slaps, a launch high into the air (seals and
  // porpoises; sea lions get rammed), blood in the water. Filmstrips: photo-hunt-<prey>-<n>.
  for (const prey of ['seal', 'porpoise', 'sealion']) {
    page = await openPage(browser, base, `?scene=Photo&whaleId=T65A&prey=${prey}`);
    await sleep(500);
    await page.evaluate(scene(`s.whales.forEach((w) => { w.mode = 'under'; w.img.setVisible(false); }); s.hunt();`));
    const seen = { tail: 0, topY: 999, blood: 0, bonus: false };
    const frames = [1500, 3500, 5500, 6300, 7200, 8600];
    const t0 = Date.now();
    let f = 0;
    while (Date.now() - t0 < 9500) {
      const st = await page.evaluate(scene(`
        const imgs = s.children.list.filter((o) => o.type === 'Image' && o.visible && o.active);
        const key = (o) => o.texture.key;
        const air = imgs.filter((o) => /^wl-(seal|porpoise)-air/.test(key(o)) && o.depth === 4700);
        return {
          tail: imgs.some((o) => key(o).startsWith('orca-tail')),
          air: air.map((o) => [o.x, o.y]),
          blood: imgs.filter((o) => key(o).startsWith('blood-')).length,
        };`));
      if (st.tail) seen.tail++;
      seen.blood = Math.max(seen.blood, st.blood);
      for (const [, y] of st.air) seen.topY = Math.min(seen.topY, y);
      // Photograph the porpoise at the top of its flight.
      if (prey === 'porpoise' && !seen.bonus && st.air.length && Date.now() - t0 > 6200) {
        const [x, y] = st.air[0];
        await page.mouse.move(x, y);
        await page.mouse.down(); await page.mouse.up();
        seen.bonus = true;
      }
      if (f < frames.length && Date.now() - t0 >= frames[f]) await shot(page, `photo-hunt-${prey}-${++f}`);
      await sleep(120);
    }
    const log = await page.evaluate(`window.__state.log.join(' | ')`);
    if (prey === 'sealion') {
      check(seen.tail > 0 && seen.topY === 999 && seen.blood >= 3, `sea lion hunt: tail slaps, a ram (no launch), blood in the water (${JSON.stringify(seen)})`);
    } else {
      check(seen.tail > 0 && seen.topY < 150 && seen.blood >= 3, `${prey} hunt: tail slaps, launched high into the air, blood in the water (${JSON.stringify(seen)})`);
    }
    if (prey === 'porpoise') check(/Photographed a Bigg's hunt/.test(log), `a photo of the launch is a behavior shot (${log.split(' | ').filter((l) => /hunt/.test(l)).join(', ')})`);
    await page.close();
  }

  // Humpback lunge with diving gulls, plus wildlife from the current location.
  page = await openPage(browser, base, '?scene=Photo&whaleId=BCY0324');
  await sleep(300);
  await page.evaluate(`(() => { window.__game.scene.getScene('Photo'); })()`);
  await page.evaluate(scene(`s.whales.forEach((w) => { w.mode = 'under'; }); s.surface(s.whales[0], 'lunge'); s.flyBy('gull', 'gull'); s.popUp('seal', 'harbor seal'); s.porpoises('harbor porpoise'); s.floater('puffin', 'tufted puffin');`));
  await sleep(900);
  const kinds = await page.evaluate(scene(`return [...new Set(s.critters.map((c) => c.kind))];`));
  check(['gull', 'seal', 'porpoise', 'puffin'].every((k) => kinds.includes(k)), `wildlife renders (${kinds.join(', ')})`);
  await shot(page, 'photo-lunge-wildlife');
  await page.close();

  // Only 5 shots, and a bald eagle is worth extra. Stacked messages never overlap.
  page = await openPage(browser, base, '?scene=Photo&whaleId=J26');
  await sleep(300);
  const e = JSON.parse(await page.evaluate(scene(`
    const shots = s.shotsLeft;
    s.whales.forEach((w) => { w.mode = 'under'; w.img.setVisible(false); });
    s.critters.filter((c) => c.kind === 'eagle').forEach((c) => s.removeCritter(c));
    s.flyBy('gull', 'gull');
    s.flyBy('eagle', 'bald eagle');
    const eagle = s.critters.find((c) => c.kind === 'eagle');
    const gull = s.critters.filter((c) => c.kind === 'gull').at(-1);
    const dur = (c) => s.tweens.getTweensOf(c.img)[0].duration;
    const eagleMs = dur(eagle), gullMs = dur(gull);
    s.tweens.killTweensOf(eagle.img);
    eagle.img.setPosition(480, 120);
    s.viewfinder.setPosition(480, 120);
    const before = window.__state.score;
    s.snap();
    return JSON.stringify({ shots, gained: window.__state.score - before, eagleMs, gullMs });`)));
  check(e.shots === 10, `the camera has 10 shots (${e.shots})`);
  // Gull speeds are random (55–95 px/s), so the eagle crosses in at most ~1/3 of the slowest gull's time.
  check(e.eagleMs <= (960 + 60) / (55 * 3) * 1000 + 1, `the eagle flies 3x as fast as the gulls (${Math.round(e.eagleMs)} ms vs a gull's ${Math.round(e.gullMs)} ms across)`);
  check(e.gained === 50, `a bald eagle photo is worth extra points (+${e.gained})`);
  await sleep(200);
  await page.evaluate(scene(`s.snap(); s.snap();`));
  await sleep(150);
  const boxes = JSON.parse(await page.evaluate(scene(`
    const texts = s.children.list.filter((o) => o.type === 'Text' && o.depth === 10000 && o.active);
    return JSON.stringify(texts.map((t) => { const b = t.getBounds(); return { y: b.y, b: b.y + b.height, x: b.x, r: b.x + b.width }; }));`)));
  const overlaps = boxes.filter((a, i) => boxes.some((o, j) => j > i && a.y < o.b && o.y < a.b && a.x < o.r && o.x < a.r)).length;
  // (Repeats of the same message show once, so the three shots leave at least two.)
  check(boxes.length >= 2 && overlaps === 0, `several messages at once stack without overlapping (${boxes.length} messages, ${overlaps} overlaps)`);
  await shot(page, 'photo-eagle');
  await page.close();
}

/** Guests wander the deck on real paths, and a seasick stroll ends in a puddle to mop. */
export async function guests(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${fn} })()`);
  await sleep(1500);
  // Clear the random events so only the guests we send are moving.
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {}; b.guests.forEach((g) => b.sendHome(g));
    b.sam.setPosition(20 * ${TILE} + 16, 4 * ${TILE} + 28); b.cameras.main.setZoom(1);`);

  const starts = JSON.parse(await boat(`
    const sent = [0, 1, 2].map(() => b.startStroll(false)).filter(Boolean);
    return JSON.stringify(sent.map((g) => ({ i: b.guests.indexOf(g), x: g.sprite.x, y: g.sprite.y })));`));
  check(starts.length >= 2, `guests set off on strolls (${starts.length})`);

  // Sample walkers: the tile under their feet must never be a wall, rail, console or counter.
  // (Seats are fine: seated guests stand up from them.)
  let bad = 0, samples = 0, moved = 0;
  for (let t = 0; t < 40; t++) {
    await sleep(100);
    const r = JSON.parse(await boat(`
      const layer = b.children.list.find((c) => c.type === 'TilemapLayer');
      let bad = 0, n = 0;
      for (const g of b.guests) {
        if (g.mode !== 'walking') continue;
        n++;
        const tile = layer.getTileAtWorldXY(g.sprite.x, g.sprite.y - 1);
        if (!tile || [1, 2, 8, 9, 12, 13, 14, 15].includes(tile.index)) bad++; // rail, wall, console, counter, table, bow
      }
      return JSON.stringify({ bad, n });`));
    bad += r.bad; samples += r.n;
    if (t === 15) await shot(page, 'guests-stroll');
  }
  for (const s of starts) {
    const p = JSON.parse(await boat(`const g = b.guests[${s.i}]; return JSON.stringify({ x: g.sprite.x, y: g.sprite.y });`));
    if (Math.hypot(p.x - s.x, p.y - s.y) > 32) moved++;
  }
  check(moved >= 1, `strolling guests actually move (${moved} of ${starts.length})`);
  check(samples > 0 && bad === 0, `walkers stay on walkable tiles (${bad} bad of ${samples} samples)`);

  // Strolls end: everyone gets home eventually.
  let home = false;
  for (let t = 0; t < 70 && !home; t++) {
    await sleep(500);
    home = await boat(`return b.guests.every((g) => g.mode === 'home');`);
  }
  const modes = await boat(`return b.guests.filter((g) => g.mode !== 'home').map((g) => g.mode + ':' + g.path.length + '@' + g.tile.x + ',' + g.tile.y + '->' + g.home.tile.x + ',' + g.home.tile.y).join(' ');`);
  check(home, `strolling guests return to their spots${home ? '' : ` (still out: ${modes})`}`);

  // A seasick guest who doesn't make it: it comes up on the deck, mid-stroll.
  const before = await boat(`b.messes.forEach((m) => m.destroy()); b.messes = []; return 0;`);
  const sick = JSON.parse(await boat(`
    const g = b.startStroll(true);
    if (g) { g.pukeIn = 0.3; g.speed = 0.9; }
    return JSON.stringify(g ? { i: b.guests.indexOf(g), x: g.sprite.x, y: g.sprite.y, speed: g.speed } : null);`));
  check(!!sick, `a guest can head off seasick (hurrying at ${sick?.speed?.toFixed(2)}×)`);
  let puke = null;
  for (let t = 0; t < 60 && !puke && sick; t++) {
    await sleep(200);
    puke = JSON.parse(await boat(`
      if (!b.messes.length) return 'null';
      const g = b.guests[${sick.i}], m = b.messes[0];
      return JSON.stringify({ mx: m.x, my: m.y, gx: g.sprite.x, gy: g.sprite.y, tinted: g.sprite.isTinted });`));
  }
  check(!!puke && before === 0, 'one who runs out of time pukes on the deck');
  if (puke) {
    check(Math.hypot(puke.gx - sick.x, puke.gy - sick.y) > 8, 'they had set off for the rail first');
    check(Math.hypot(puke.mx - puke.gx, puke.my - puke.gy) < 48, `the puddle is at their feet (${Math.round(Math.hypot(puke.mx - puke.gx, puke.my - puke.gy))}px)`);
    check(puke.tinted, 'the sick guest looks green');
    // Close-up mid-heave: center the camera (which follows Sam) just above the guest.
    await boat(`b.sam.body.enable = false; b.sam.setPosition(${puke.gx}, ${puke.gy} + 40); b.cameras.main.setZoom(3);`);
    await sleep(150);
    await shot(page, 'guests-vomit');
    await boat(`b.cameras.main.setZoom(1); b.sam.setPosition(20 * ${TILE} + 16, 4 * ${TILE} + 28); b.sam.body.enable = true;`);
    await sleep(1200);
    await shot(page, 'guests-puke');
  }
  await sleep(4000);

  // One who makes it: over the side at the rail, and nothing to mop.
  await boat(`b.messes.forEach((m) => m.destroy()); b.messes = []; b.guests.forEach((g) => g.mode !== 'home' && b.sendHome(g));`);
  const lucky = JSON.parse(await boat(`
    const g = b.startStroll(true);
    if (g) g.pukeIn = 99;
    return JSON.stringify(g ? { i: b.guests.indexOf(g), dest: g.dest.tile } : null);`));
  let made = false;
  for (let t = 0; t < 60 && !made && lucky; t++) {
    await sleep(200);
    made = await boat(`const g = b.guests[${lucky.i}]; return g.mode === 'sick' && g.tile.x === ${lucky.dest.x} && g.tile.y === ${lucky.dest.y};`);
    if (made) {
      // Sam stands just behind (above) them so the camera frames the rail without covering it.
      await boat(`const g = b.guests[${lucky.i}]; b.sam.body.enable = false; b.sam.setPosition(g.sprite.x - 60, g.sprite.y - 20); b.cameras.main.setZoom(3);`);
      await sleep(350);
      await shot(page, 'guests-over-the-side');
      await boat(`b.cameras.main.setZoom(1); b.sam.body.enable = true;`);
    }
  }
  check(made, 'one who makes it to the rail leans over the side');
  await sleep(800);
  check((await boat('return b.messes.length;')) === 0, '…and leaves nothing to mop');
  await sleep(3000);

  // The race: a crowd of queasy guests, about half should make it (some hurry, some dawdle).
  await boat(`b.guests.forEach((g) => g.mode !== 'home' && b.sendHome(g)); b.messes.forEach((m) => m.destroy()); b.messes = [];
    window.__race = { rail: 0, deck: 0 };
    const over = b.overTheSide.bind(b), deck = b.guestPukes.bind(b);
    b.overTheSide = (g, d) => { window.__race.rail++; over(g, d); };
    b.guestPukes = (g) => { window.__race.deck++; deck(g); };`);
  for (let wave = 0; wave < 4; wave++) {
    await boat(`for (let i = 0; i < 6; i++) b.startStroll(true);`);
    await sleep(7000);
    await boat(`b.guests.forEach((g) => (g.mode === 'lingering' || g.mode === 'walking') && g.pukeIn === undefined && b.sendHome(g));`);
    await sleep(3500);
  }
  const race = await boat('return window.__race;');
  const n = race.rail + race.deck, share = n ? race.rail / n : 0;
  check(n >= 12 && share >= 0.25 && share <= 0.75, `some make it to the rail, many don't (${race.rail} over the side, ${race.deck} on the deck)`);
  await page.close();
}

/**
 * ID guide from a dev URL (one painted photo): the right answers all the way through, and Jack
 * with two wrong families. The full flow from a real roll is the `idflow` check.
 */
export async function identify(browser, base) {
  const scene = (fn) => `(() => { const s = window.__game.scene.getScene('Identify'); ${fn} })()`;
  const texts = () => scene(`return s.children.list.filter((c) => c.type === 'Text').map((c) => c.text).join(' | ');`);
  const score = (page) => page.evaluate(`(async () => (await import('/src/state/GameState.ts')).GameState.score)()`);
  const until = async (page, stage) => {
    for (let i = 0; i < 40 && (await page.evaluate(scene('return s?.stage;'))) !== stage; i++) await sleep(150);
  };

  let page = await openPage(browser, base, '?scene=Identify&whaleId=J26&quality=0.9');
  await until(page, 'ecotype');
  await shot(page, 'identify');
  let s0 = await score(page);
  await page.evaluate(scene(`s.answerEcotype('srkw');`));
  check((await score(page)) - s0 === 25, `the right ecotype call: +${(await score(page)) - s0}`);
  const group = await page.evaluate(scene('return s.whale.catalog.group;'));
  const roster = await page.evaluate(`(async () => (await import('/src/data/whales.ts')).familyRoster('${group}'))()`);
  await page.evaluate(scene(`Object.assign(s.counts, ${JSON.stringify(roster)}); s.familyStep();`));
  await sleep(200);
  const btn = await page.evaluate(scene(`return s.familyButtons.find((b) => b.key === s.whale.catalog.group);`));
  check(!!btn, `the ${group} are on the list`);
  await page.mouse.click(btn.x, btn.y);
  await sleep(300);
  await shot(page, 'identify-family-page');
  s0 = await score(page);
  await page.evaluate(scene(`s.guessFamily(s.whale.catalog.group);`));
  check((await score(page)) - s0 === 100, `the right family on the first guess: +${(await score(page)) - s0}`);
  check((await page.evaluate(texts())).includes('YES!'), 'and says so');
  await page.evaluate(scene('s.roulette();'));
  await until(page, 'whale');
  const ids = await page.evaluate(scene('return s.whaleCards.map((c) => c.id);'));
  check(ids.includes('J26') && ids.length >= 3, `step 4 shows J26 among the family (${ids.join(', ')})`);
  await shot(page, 'identify-whale');
  const card = await page.evaluate(scene(`return s.whaleCards.find((c) => c.id === 'J26');`));
  await page.mouse.click(card.x, card.y);
  await sleep(300);
  check((await page.evaluate(texts())).includes("YES! That's J26"), 'picking the right whale reveals it');
  await shot(page, 'identify-reveal');
  await page.close();

  // Jack: the wrong ecotype, then two wrong families: corrected each time, still his family at the end.
  page = await openPage(browser, base, '?scene=Identify&whaleId=T137A&quality=0.8');
  await until(page, 'ecotype');
  await page.evaluate(scene(`s.answerEcotype('srkw');`));
  check((await page.evaluate(texts())).includes("Not quite: these are Bigg's"), 'a wrong ecotype call gets corrected');
  const others = await page.evaluate(scene(`s.countStep(); s.familyStep(); return s.pool.filter((k) => k !== s.whale.catalog.group);`));
  await page.evaluate(scene(`s.guessFamily('${others[0]}'); s.guessFamily('${others[1]}');`));
  check((await page.evaluate(texts())).includes('this is the T137s'), 'two wrong families: the right one is shown');
  await page.evaluate(scene('s.roulette();'));
  await until(page, 'whale');
  const jack = await page.evaluate(scene('return s.whaleCards.map((c) => c.id);'));
  check(jack.includes('T137A') && jack.filter((id) => /^T137/.test(id)).length >= 2, `step 4 is Jack among his family (${jack.join(', ')})`);
  await shot(page, 'identify-jack-family');
  await page.close();

  // Humpbacks don't live in matrilines: straight to the individual.
  page = await openPage(browser, base, '?scene=Identify&whaleId=BCY0324&quality=0.9');
  await until(page, 'whale');
  const st = await page.evaluate(scene(`return { stage: s.stage, whales: s.whaleCards.length, pool: s.pool.length };`));
  check(st.stage === 'whale' && st.pool === 0 && st.whales >= 3, `humpbacks skip the family steps (${JSON.stringify(st)})`);
  await page.close();
}

/**
 * ID marks: every living orca and humpback is identifiable, marks the guide describes are
 * used, relatives look different, and eye-patch / fluke photos lead to matching ID cards.
 * Also paints a gallery of families (.shots/idmarks-gallery-*.png) to eyeball the art.
 */
export async function idmarks(browser, base) {
  let page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const d = await page.evaluate(() => {
    const c = window.__catalog;
    const pool = (sp) => c.identifiable(sp);
    const f = (id) => c.getWhale(id).features;
    // Relatives too alike to tell apart, in either view.
    const alike = [];
    for (const sp of ['srkw', 'biggs']) {
      const byFam = new Map();
      for (const w of pool(sp)) byFam.set(w.catalog.group, [...(byFam.get(w.catalog.group) ?? []), w]);
      for (const ws of byFam.values()) {
        for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
          const a = ws[i].features, b = ws[j].features;
          // Real marks are exempt (J44 and J45 really are look-alikes); generated ones must differ.
          const side = !(a.real?.side && b.real?.side) && c.sideDistance(a, b) < 0.6;
          const eye = !(a.real?.eye && b.real?.eye) && c.eyeDistance(a.eye, b.eye) < 0.5;
          if (side || eye) alike.push(`${ws[i].id}~${ws[j].id}`);
        }
      }
    }
    const picks = new Set(Array.from({ length: 80 }, () => c.pickEncounterWhale('biggs')?.id));
    return {
      n: { srkw: pool('srkw').length, biggs: pool('biggs').length, humpback: pool('humpback').length, gray: pool('gray').length },
      everyOrcaHasEye: [...pool('srkw'), ...pool('biggs')].every((w) => w.features.eye),
      everyHumpbackHasFluke: pool('humpback').every((w) => w.features.fluke),
      saddles: Object.fromEntries(['J47', 'J16', 'J42', 'K27', 'L94', 'L118'].map((id) => [id, f(id).saddle])),
      j47nicks: f('J47').nicks, j65calf: f('J65').calf, j35calf: !!f('J35').calf,
      bigMamaCompanions: c.travelCompanions('BCY0324').map((w) => w.id),
      alike, picks: picks.size,
    };
  });
  check(d.n.srkw === 77 && d.n.biggs > 200 && d.n.humpback >= 5 && d.n.gray === 0, `every living orca and recent humpback is identifiable (${JSON.stringify(d.n)})`);
  check(d.everyOrcaHasEye && d.everyHumpbackHasFluke, 'orcas have eye patches, humpbacks have flukes');
  const s = d.saddles;
  check(s.J47 === 'finger' && s.J16 === 'finger' && s.J42 === 'hook' && s.K27 === 'closed' && s.L94 === 'hook' && s.L118 === 'finger',
    `left saddles follow the guide's descriptions (${JSON.stringify(s)})`);
  check(d.j47nicks.length >= 1 && d.j47nicks.some((n) => n > 0.3 && n < 0.6), `Notch has his notch mid-fin (${d.j47nicks})`);
  check(d.j65calf && !d.j35calf, 'this year\'s calf (J65) gets newborn orange patches; his mom does not');
  check(d.bigMamaCompanions.length === 1, `Big Mama travels with her new calf only (${d.bigMamaCompanions.join(', ')})`);
  check(d.alike.length === 0, `relatives are never look-alikes (${d.alike.length}: ${d.alike.slice(0, 6).join(', ')})`);
  check(d.picks >= 25, `Bigg's encounters vary (${d.picks} different whales in 80 trips)`);

  // Gallery of ID cards for a few families, painted with the game's own art code.
  for (const [name, group, view] of [['jpod', 'J16s', 'side'], ['jpod-eyes', 'J17s', 'eye'], ['jpod-eyes2', 'J11s', 'eye'], ['kpod', 'K12s', 'side'], ['biggs', 'T36As', 'side'], ['flukes', "Big Mama's family", 'fluke'], ['flukes2', 'Puget Sound humpbacks', 'fluke']]) {
    await page.evaluate(async ({ group, view }) => {
      const art = await import('/src/art/whaleArt.ts');
      const c = window.__catalog;
      const ws = c.identifiable(group.includes('humpback') || group.includes('Mama') ? 'humpback' : /^[JKL]/.test(group) ? 'srkw' : 'biggs').filter((w) => w.catalog.group === group).slice(0, 8);
      document.getElementById('gallery')?.remove();
      const cv = document.createElement('canvas');
      cv.id = 'gallery';
      cv.width = 4 * 76; cv.height = Math.ceil(ws.length / 4) * 84;
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: `${cv.width * 3}px`, height: `${cv.height * 3}px`, imageRendering: 'pixelated', background: '#fff', zIndex: 10 });
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ws.forEach((w, i) => {
        const x = (i % 4) * 76 + 2, y = Math.floor(i / 4) * 84 + 2;
        art.paintIdView(ctx, view, w.species, w.features, x, y, 72, 70);
        ctx.fillStyle = '#123'; ctx.font = '8px monospace'; ctx.fillText(w.id, x + 2, y + 79);
      });
      document.body.appendChild(cv);
    }, { group, view });
    await sleep(200);
    await shot(page, `idmarks-gallery-${name}`);
  }
  // Whole bodies, side by side: humpbacks (long, small knobby dorsal, white flippers and belly) vs an orca.
  await page.evaluate(async () => {
    const art = await import('/src/art/whaleArt.ts');
    const c = window.__catalog;
    const ids = ['BCY0324', c.identifiable('humpback')[5].id, 'J27'];
    document.getElementById('gallery')?.remove();
    const cv = document.createElement('canvas');
    cv.id = 'gallery'; cv.width = 480; cv.height = 270;
    Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: '960px', height: '540px', imageRendering: 'pixelated', zIndex: 10 });
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#7fb0c8'; ctx.fillRect(0, 0, cv.width, cv.height);
    let y = 4;
    for (const id of ids) {
      const w = c.getWhale(id);
      const sz = art.whaleCanvasSize(w.species, w.features, 1);
      art.paintWhale(ctx, w.species, w.features, 8 + sz.ox, y + sz.oy, 1);
      ctx.fillStyle = '#123'; ctx.font = '8px monospace'; ctx.fillText(id, 2, y + 8);
      y += sz.h + 2;
    }
    document.body.appendChild(cv);
  });
  await sleep(200);
  await shot(page, 'idmarks-bodies');
  await page.close();

  // A spy-hop is an eye-patch ID shot.
  const photo = (fn) => `(() => { const s = window.__game.scene.getScene('Photo'); ${fn} })()`;
  page = await openPage(browser, base, '?scene=Photo&whaleId=J27');
  await sleep(600);
  await page.evaluate(photo(`const w = s.whales[0]; w.mode = 'under'; w.img.setVisible(false); s.surface(w, 'spyhop');`));
  await sleep(1700);
  let w = await page.evaluate(photo(`const w = s.whales[0]; return { x: w.img.x, y: w.img.y + 60 * w.scale, view: w.view, e: w.e };`));
  check(w.view === 'eye' && w.e > 0.9, `a spy-hop shows the eye patch (${JSON.stringify(w)})`);
  await page.mouse.move(w.x, w.y);
  await page.mouse.click(w.x, w.y);
  await sleep(150);
  w = await page.evaluate(photo(`return s.best.get(s.whales[0].profile.id);`));
  check(w?.view === 'eye' && w.q > 0.3, `…and a photo of it counts as an eye-patch ID (${JSON.stringify(w)})`);
  await shot(page, 'idmarks-spyhop');
  await page.close();

  // A humpback lifts its fluke.
  page = await openPage(browser, base, '?scene=Photo&whaleId=BCY0324');
  await sleep(600);
  await page.evaluate(photo(`const w = s.whales[0]; w.mode = 'under'; w.img.setVisible(false); s.surface(w, 'fluke');`));
  await sleep(2000);
  w = await page.evaluate(photo(`const w = s.whales[0]; return { x: w.img.x, y: w.img.y - w.fluke.hw * 0.3 * 2, view: w.view, e: w.e, key: w.img.texture.key };`));
  check(w.view === 'fluke' && w.e > 0.9 && w.key.startsWith('fluke-'), `a humpback fluke-up shows the fluke underside (${JSON.stringify(w)})`);
  await page.mouse.move(w.x, w.y);
  await page.mouse.click(w.x, w.y);
  await sleep(150);
  w = await page.evaluate(photo(`return s.best.get(s.whales[0].profile.id);`));
  check(w?.view === 'fluke' && w.q > 0.4, `…and a photo of it counts as a fluke ID (${JSON.stringify(w)})`);
  await shot(page, 'idmarks-fluke-up');
  await page.close();

  // Humpbacks porpoise: a few rolling breaths, then (on a dive) the fluke comes up.
  const watchRolls = async (move) => {
    page = await openPage(browser, base, '?scene=Photo&whaleId=BCY0324');
    await sleep(600);
    await page.evaluate(photo(`const w = s.whales[0]; w.mode = 'under'; w.img.setVisible(false); s.surface(w, '${move}');`));
    const seen = { rolls: 0, peak: 0, fluke: false, modes: [] };
    let up = false;
    for (let i = 0; i < 90; i++) {
      await sleep(120);
      const st = await page.evaluate(photo(`const w = s.whales[0]; return { mode: w.mode, e: w.e, view: w.view };`));
      if (seen.modes.at(-1) !== st.mode) seen.modes.push(st.mode);
      if (st.mode === 'porpoise') {
        seen.peak = Math.max(seen.peak, st.e);
        if (!up && st.e > 0.6) seen.rolls++;
        up = st.e > 0.3 ? up || st.e > 0.6 : false;
        if (seen.rolls === 1 && st.e > 0.8 && !seen.shot) {
          seen.shot = true;
          await shot(page, `idmarks-porpoise-${move}`);
        }
      }
      if (st.view === 'fluke' && st.e > 0.9) seen.fluke = true;
      if (st.mode === 'under' && seen.modes.length > 1) break;
    }
    await page.close();
    delete seen.shot;
    return seen;
  };
  let rolls = await watchRolls('dive');
  check(rolls.rolls >= 2 && rolls.fluke && rolls.modes.join() === 'porpoise,fluke,under', `a humpback dive: rolls at the surface, then flukes (${JSON.stringify(rolls)})`);
  rolls = await watchRolls('porpoise');
  check(rolls.rolls >= 2 && !rolls.fluke && rolls.modes.join() === 'porpoise,under', `…and sometimes just rolls and slips under, no fluke (${JSON.stringify(rolls)})`);

  // ID guide pages for an eye-patch photo and a fluke photo.
  const id = (fn) => `(() => { const s = window.__game.scene.getScene('Identify'); ${fn} })()`;
  const until = async (stage) => {
    for (let i = 0; i < 40 && (await page.evaluate(id('return s?.stage;'))) !== stage; i++) await sleep(150);
  };
  const cardKeys = (kind) => `s.children.list.filter((o) => o.type === 'Image').map((o) => o.texture.key).filter((k) => k.startsWith('${kind}')).length`;
  page = await openPage(browser, base, '?scene=Identify&whaleId=J27&quality=0.9&view=eye');
  await until('ecotype');
  await page.evaluate(id(`s.answerEcotype('srkw'); s.countStep(); s.familyStep(); s.guessFamily(s.whale.catalog.group); s.roulette();`));
  await until('whale');
  let st = await page.evaluate(id(`return { view: s.pick.whale.view, ids: s.whaleCards.map((c) => c.id), keys: ${cardKeys('idview-eye')} };`));
  check(st.view === 'eye' && st.ids.length >= 3 && st.keys >= 3, `eye-patch photo → eye-patch cards (${JSON.stringify(st)})`);
  await shot(page, 'idmarks-eye-cards');
  await page.close();

  page = await openPage(browser, base, '?scene=Identify&whaleId=BCY0324&quality=0.9&view=fluke');
  await until('whale');
  st = await page.evaluate(id(`return { view: s.pick.whale.view, fam: s.pool.length, ids: s.whaleCards.map((c) => c.id) };`));
  check(st.view === 'fluke' && st.fam === 0 && st.ids.length >= 3, `fluke photo → fluke cards, no family step (${JSON.stringify(st)})`);
  await shot(page, 'idmarks-fluke-cards');
  let card = await page.evaluate(id(`return s.whaleCards.find((c) => c.id === s.whale.id);`));
  await page.mouse.click(card.x, card.y);
  await sleep(300);
  const txt = await page.evaluate(id(`return s.children.list.filter((c) => c.type === 'Text').map((c) => c.text).join(' | ');`));
  check(txt.includes('YES!'), 'matching the fluke identifies Big Mama');
  await shot(page, 'idmarks-fluke-reveal');
  await page.close();
}

/** Guest questions: a correct and a sassy answer every time, shuffled; sass earns a star. */
export async function questions(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${fn} })()`);
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {};`);
  const ask = () => boat(`b.guestAsks(); const g = b.guests.find((g) => g.question); b.answerGuest(g); return null;`);
  const choose = async (kind) => {
    const order = await boat(`return b.answerOrder;`);
    for (let i = 0; i < order.indexOf(kind); i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await sleep(300);
    return order;
  };
  const gs = () => boat(`return { kind: b.lastAnswer, busy: b.ui.busy };`);

  const orders = [];
  const results = [];
  for (const kind of ['sassy', 'correct', 'sassy', 'correct', 'sassy', 'correct']) {
    await ask();
    await sleep(400);
    const before = await page.evaluate(`(() => { const t = window.__game.scene.getScene('UI').hudText.text; return t; })()`);
    orders.push((await choose(kind)).join(','));
    if (kind === 'sassy' && results.length === 0) {
      // The sass star pops up big, then shrinks onto the small ⭐ in the text.
      const bigStars = () => page.evaluate(`window.__game.scene.getScene('UI').children.list.filter((c) => c.type === 'Text' && c.text === '⭐' && c.style.fontSize === '96px').map((c) => c.scale)`);
      const early = await bigStars();
      await shot(page, 'question-star-big');
      await sleep(550);
      await shot(page, 'question-star-shrinking');
      await sleep(900);
      const late = await bigStars();
      await shot(page, 'question-star-landed');
      check(early.length === 1 && early[0] > 0.5, `a big sass star pops up (scale ${early[0]?.toFixed(2)})`);
      check(late.length === 0, 'it shrinks away, leaving the small star');
    }
    const after = await page.evaluate(`window.__game.scene.getScene('UI').hudText.text`);
    results.push({ kind, got: (await gs()).kind, before, after });
    await page.keyboard.press('Enter'); // close the reaction
    await sleep(300);
  }
  check(orders.every((o) => o.split(',').sort().join() === 'correct,sassy'), 'every question offers a correct and a sassy answer');
  check(new Set(orders).size >= 2, `the order is mixed (${[...new Set(orders)].join(' / ')})`);
  check(results.every((r) => r.got === r.kind), 'the picked answer is the one scored');

  const pts = (t) => Number(t.match(/PTS (\d+)/)[1]);
  const stars = (t) => Number(t.match(/⭐(\d+)/)?.[1] ?? 0);
  const bad = results.filter((r) => {
    const dp = pts(r.after) - pts(r.before), ds = stars(r.after) - stars(r.before);
    return r.kind === 'sassy' ? dp !== 1 || ds !== 1 : dp !== 1 || ds !== 0;
  });
  check(bad.length === 0, `correct = +1 point, sassy = +1 point and a star${bad.length ? ` (${JSON.stringify(bad)})` : ''}`);
  await shot(page, 'question-hud-stars');
  await page.close();
}

/**
 * Mini-games (blanket run, binocular rush): each trip offers both, one per whale dive, as a
 * pop-up. While one is on the regular game is frozen; requests wait for Sam; a whale splash
 * goes off in the first 3 s; Sam carries up to 3 at a time.
 */
export async function minigames(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${fn} })()`);
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {};`);
  // Let the trip's opening moments (announcements) pass, so the first offer isn't skipped as busy.
  await sleep(3000);
  for (let i = 0; i < 20 && (await boat(`return b.ui.busy;`)); i++) await sleep(250);
  const dive = () => boat(`b.startEncounter('srkw', 'port'); b.endEncounter();`);

  // Dive 1: decline. Dive 2: accept the other game. Dive 3: nothing left to offer.
  await dive();
  await sleep(3200);
  const first = await boat(`return b.ui.busy ? b.miniGamesLeft.length : -1;`);
  check(first === 1, 'the first whale dive offers a mini-game in a pop-up');
  await shot(page, 'minigame-popup-1');
  await page.keyboard.press('ArrowRight'); await sleep(100);
  await page.keyboard.press('Enter'); await sleep(500);
  check(await boat(`return !b.miniGame && !b.ui.busy;`), '"I don\'t care about them" closes it and nothing starts');

  await dive();
  await sleep(3200);
  await shot(page, 'minigame-popup-2');
  await page.keyboard.press('Enter'); await sleep(400);
  const kind1 = await boat(`return b.miniGame?.kind ?? null;`);
  check(!!kind1, `the second dive offers the other game, and accepting starts it (${kind1})`);
  await boat(`b.endMiniGame();`); await sleep(300);
  await page.keyboard.press('Enter'); await sleep(400);
  await dive();
  await sleep(3200);
  check(await boat(`return !b.ui.busy && !b.miniGame;`), 'a third dive offers nothing: two mini-games per trip');

  for (const kind of ['blankets', 'binoculars']) {
    // Start from out on the deck: the game should bring Sam into the cabin.
    await boat(`b.sam.setPosition(34 * ${TILE} + 16, 11 * ${TILE} + 28);`);
    await sleep(100);
    await boat(`b.startMiniGame('${kind}');`);
    await sleep(200);
    let st = JSON.parse(await boat(`return JSON.stringify({ kind: b.miniGame.kind, asks: b.guests.filter((g) => g.wants).length, src: b.miniGame.def.source,
      sam: { x: Math.floor(b.sam.x / ${TILE}), y: Math.floor((b.sam.y - 1) / ${TILE}) }, start: b.miniGame.def.samStart });`));
    check(st.kind === kind && st.asks >= 3, `${kind}: starts with 3 guests asking (${st.asks})`);
    check(st.sam.x === st.start.x && st.sam.y === st.start.y, `${kind}: Sam is moved into the cabin, next to the ${kind === 'blankets' ? 'basket' : 'crate'} (tile ${st.sam.x},${st.sam.y})`);
    await shot(page, `minigame-${kind}-start`);
    const t0 = await page.evaluate(`window.__state.minutes`);

    // Requests wait for Sam: after 7 s nobody has given up.
    const before = await boat(`return b.guests.filter((g) => g.wants).map((g) => b.guests.indexOf(g));`);
    await sleep(3000);
    const splash = await boat(`return b.miniGame.splashAt ?? null;`);
    check(splash !== null && splash <= 3000, `${kind}: a whale splash goes off in the first 3 s (${splash} ms)`);
    await sleep(4000);
    const still = await boat(`return b.guests.filter((g) => g.wants).map((g) => b.guests.indexOf(g));`);
    const outside = await boat(`return b.guests.filter((g) => g.wants && !b.guestInside(g)).length;`);
    check(outside === 0 && still.length >= 3, `${kind}: only guests inside the cabin ask (${still.length} asking, ${outside} outside)`);
    check(before.every((i) => still.includes(i)), `${kind}: requests stay until Sam brings the item (${before.length} still waiting after 7 s)`);

    const frozen = JSON.parse(await boat(`
      b.sam.setPosition(b.captain.x, b.captain.y + 10);
      const nearCaptain = b.nearestInteractable()?.label ?? null;
      return JSON.stringify({ minutes: window.__state.minutes, nearCaptain });`));
    check(frozen.minutes === t0 && frozen.nearCaptain === null, `${kind}: the regular game is frozen (clock ${t0} → ${frozen.minutes}, captain: ${frozen.nearCaptain})`);

    // Hustle: 60% faster than normal walking.
    await boat(`b.sam.setPosition(20 * ${TILE} + 16, 4 * ${TILE} + 28);`);
    await page.keyboard.down('ArrowRight'); await sleep(250);
    const vx = await boat(`return b.sam.body.velocity.x;`);
    await page.keyboard.up('ArrowRight');
    check(Math.abs(vx - 75 * 2 * 1.6) < 1, `${kind}: Sam runs 60% faster (${vx} px/s)`);

    // Grab 3 at the source (the limit), deliver 3.
    // The pickup spot: inside the naturalist station, where both are in reach.
    await boat(`b.sam.setPosition(${st.start.x} * ${TILE} + 16, ${st.start.y} * ${TILE} + 28);`);
    await sleep(150);
    for (let i = 0; i < 3; i++) { await page.keyboard.press(' '); await sleep(120); }
    const carrying = await boat(`return b.miniGame.carrying;`);
    const canGrab = await boat(`return b.miniGameInteractables().some((i) => i.label.startsWith(b.miniGame.def.grab));`);
    check(carrying === 3 && !canGrab, `${kind}: SPACE at the source grabs one per press, up to 3 (${carrying}, can grab more: ${canGrab})`);
    await shot(page, `minigame-${kind}-carrying`);
    // No new requests while delivering: a guest who just got one can ask again (by design),
    // which drops theirs and made the count below flaky.
    await boat(`b._guestWants = b.guestWants; b.guestWants = () => {};`);
    for (let i = 0; i < 3; i++) {
      await boat(`const g = b.guests.find((g) => g.wants); b.sam.setPosition(g.sprite.x, g.sprite.y + 8);`);
      await sleep(150);
      await page.keyboard.press('e');
      await sleep(250);
    }
    st = JSON.parse(await boat(`return JSON.stringify({ delivered: b.miniGame.delivered, carrying: b.miniGame.carrying, gear: b.guests.filter((g) => g.gear['${kind}']).length, banner: b.ui.banner.text });`));
    await boat(`b.guestWants = b._guestWants;`);
    check(st.delivered === 3 && st.carrying === 0 && st.gear === 3, `${kind}: each delivery hands one off and the guest keeps it (${st.delivered} delivered, ${st.gear} wearing)`);
    check(/ 3 +0:\d\d$/.test(st.banner), `${kind}: the banner shows the count and countdown ("${st.banner}")`);
    // A guest who has one asks again: their current one disappears, and another delivery scores again.
    const again = JSON.parse(await boat(`
      const g = b.guests.find((g) => g.gear['${kind}']);
      b.guests.forEach((o) => b.clearWants(o, false));
      const modes = b.guests.map((o) => o.mode);
      b.guests.forEach((o) => { if (o !== g) o.mode = 'walking'; });
      b.guestWants();
      b.guests.forEach((o, i) => { o.mode = modes[i]; });
      return JSON.stringify({ i: b.guests.indexOf(g), asks: !!g.wants, hasOld: !!g.gear['${kind}'] });`));
    check(again.asks && !again.hasOld, `${kind}: a guest can ask again, and their current one disappears (${JSON.stringify(again)})`);
    const st2 = JSON.parse(await boat(`
      const g = b.guests[${again.i}];
      const before = window.__state.score;
      b.miniGame.carrying = 1; b.giveItem(g);
      return JSON.stringify({ gained: window.__state.score - before, delivered: b.miniGame.delivered, wearing: !!g.gear['${kind}'] });`));
    check(st2.gained === 1 && st2.delivered === 4 && st2.wearing, `${kind}: giving them another one scores again (${JSON.stringify(st2)})`);
    await boat(`b.sam.setPosition(20 * ${TILE} + 16, 4 * ${TILE} + 28); b.cameras.main.setZoom(1);`);
    await sleep(500);
    await shot(page, `minigame-${kind}-delivered`);
    await boat(`b.cameras.main.setZoom(3);`);

    await boat(`b.miniGame.endsAt = b.time.now + 300;`);
    await sleep(800);
    st = JSON.parse(await boat(`return JSON.stringify({ on: !!b.miniGame, asks: b.guests.filter((g) => g.wants).length, busy: b.ui.busy, banner: b.ui.banner.visible });`));
    check(!st.on && st.asks === 0 && st.busy && !st.banner, `${kind}: ends on time, clears requests and reports`);
    await shot(page, `minigame-${kind}-end`);
    await page.keyboard.press('Enter');
    await sleep(400);
  }

  // Rough seas: zoomed out on the whole boat, green guests anywhere, walk them to a rail.
  for (let i = 0; i < 6 && (await boat(`return b.ui.busy;`)); i++) { await page.keyboard.press('Enter'); await sleep(400); }
  const zoomBefore = await boat(`return b.cameras.main.zoom;`);
  await boat(`b.startMiniGame('seasick');`);
  await sleep(900);
  let rs = JSON.parse(await boat(`const cam = b.cameras.main, v = cam.worldView, bc = b.bowCol(), T = ${TILE};
    return JSON.stringify({ zoom: cam.zoom,
    fill: ((bc + 1) * T - 2 * T) / v.width, inX: v.x <= 2 * T && v.right >= (bc + 1) * T, inY: v.y <= 0 && v.bottom >= b.boatH,
    square: b.layer.getTileAt(bc, 6)?.collides === true && !b.layer.getTileAt(bc + 1, 6) && !b.bowParts.some((o) => o.visible),
    map: b.ui.sideWidgets.some((o) => o.visible),
    green: b.guests.filter((g) => g.queasyIn !== undefined).length, bubbles: b.guests.filter((g) => g.wants).length });`));
  check(rs.zoom < zoomBefore && rs.inX && rs.inY && rs.fill > 0.93, `rough seas: the whole boat fills the screen (zoom ${zoomBefore} → ${rs.zoom.toFixed(2)}, ${Math.round(rs.fill * 100)}% of the width)`);
  check(!rs.map, 'rough seas: the minimap and buttons step aside');
  check(rs.square, 'rough seas: the bow is cut off, a straight rail closes the front');
  check(rs.green >= 2 && rs.bubbles === rs.green, `rough seas: guests turn green with a sick bubble (${rs.green})`);
  // Over the whole boat: let a few more go green, some should be outside the cabin.
  await boat(`for (let i = 0; i < 6; i++) b.guestGoesGreen();`);
  const greenMax = await boat(`return b.guests.filter((g) => g.queasyIn !== undefined).length;`);
  check(greenMax <= 3, `rough seas: at most 3 guests green at once (${greenMax})`);
  rs = JSON.parse(await boat(`return JSON.stringify({ outside: b.guests.filter((g) => g.queasyIn !== undefined && !b.guestInside(g)).length,
    inside: b.guests.filter((g) => g.queasyIn !== undefined && b.guestInside(g)).length });`));
  await shot(page, 'minigame-seasick');
  check(rs.outside + rs.inside >= 3, `rough seas: green guests all over the boat (${rs.inside} in the cabin, ${rs.outside} outside)`);
  // Grab one: they follow Sam.
  const grabbed = JSON.parse(await boat(`
    const g = b.guests.find((o) => o.queasyIn !== undefined && o.mode === 'home');
    g.queasyIn = 30;
    if (!g.gear.blankets) g.gear.blankets = b.add.image(g.sprite.x, g.sprite.y, 'blanket-worn').setOrigin(0.5, 0); // a blanket from the earlier game
    b.sam.body.reset(g.sprite.x + 10, g.sprite.y);
    const label = b.nearestInteractable()?.label;
    b.nearestInteractable()?.action();
    return JSON.stringify({ i: b.guests.indexOf(g), label, mode: g.mode, escort: b.miniGame.escort === g });`));
  check(grabbed.label === 'Help to the rail' && grabbed.mode === 'escorted' && grabbed.escort, `rough seas: Sam grabs a green guest (${JSON.stringify(grabbed)})`);
  await page.keyboard.down('ArrowLeft'); await sleep(400); await page.keyboard.up('ArrowLeft');
  const held = JSON.parse(await boat(`const g = b.guests[${grabbed.i}]; return JSON.stringify({ dx: Math.abs(g.sprite.x - b.sam.x), above: b.sam.y - g.sprite.y, angle: g.sprite.angle, moved: b.sam.x, gear: g.gear.blankets.visible });`));
  check(held.dx <= 8 && held.above > 10 && held.above < 40 && Math.abs(held.angle) === 90 && !held.gear, `rough seas: Sam carries the guest in her arms as she walks (${JSON.stringify(held)})`);
  await shot(page, 'minigame-seasick-carry');
  { // a close-up of Sam with the guest in her arms, to eyeball that they touch
    const c = JSON.parse(await boat(`const cam = b.cameras.main, z = cam.zoom / b.scale.zoom;
      return JSON.stringify({ x: (b.sam.x - cam.worldView.x) * z, y: (b.sam.y - cam.worldView.y) * z, z });`));
    await page.screenshot({ path: path.join(OUT, 'minigame-seasick-carry-zoom.png'),
      clip: { x: c.x - 40, y: c.y - 70, width: 80, height: 80, scale: 6 } });
  }
  // To the rail: over the side, +1.
  const railed = JSON.parse(await boat(`
    const d = b.guestDestinations().rail.find((r) => !b.guests.some((o) => o.home.tile.x === r.tile.x && o.home.tile.y === r.tile.y));
    b.sam.body.reset(${TILE} * d.tile.x + ${TILE} / 2, ${TILE} * d.tile.y + ${TILE} - 4);
    const before = window.__state.score, messes = b.messes.length;
    const it = b.nearestInteractable();
    it?.action();
    const g = b.guests[${grabbed.i}];
    return JSON.stringify({ label: it?.label, gained: window.__state.score - before, delivered: b.miniGame.delivered, mode: g.mode, messes: b.messes.length - messes, escort: !!b.miniGame.escort, upright: g.sprite.angle === 0 && g.gear.blankets.visible });`));
  check(railed.label === 'Over the rail!' && railed.gained === 1 && railed.delivered === 1 && railed.mode === 'sick' && railed.messes === 0 && !railed.escort && railed.upright,
    `rough seas: at the rail it goes over the side, +1, no mess (${JSON.stringify(railed)})`);
  await sleep(400);
  await shot(page, 'minigame-seasick-rail');
  // Too late: one pukes on the deck, -1 and a puddle (gone after the mini-game).
  const late = JSON.parse(await boat(`
    const g = b.guests.find((o) => o.queasyIn !== undefined && o.mode === 'home');
    g.queasyIn = 0.01;
    return JSON.stringify({ score: window.__state.score, messes: b.messes.length, puddles: b.miniPuddles.length });`));
  await sleep(1500);
  const after = JSON.parse(await boat(`return JSON.stringify({ score: window.__state.score, messes: b.messes.length, puddles: b.miniPuddles.length, missed: b.miniGame.missed });`));
  check(after.missed === 1 && after.score === Math.max(0, late.score - 1) && after.puddles === late.puddles + 1 && after.messes === late.messes,
    `rough seas: a guest who doesn't make it pukes on the deck, -1 (${JSON.stringify({ late, after })})`);
  // The end: zoom back in, no green left, the report counts both.
  await boat(`b.miniGame.endsAt = b.time.now + 100;`);
  await sleep(1200);
  rs = JSON.parse(await boat(`return JSON.stringify({ on: !!b.miniGame, puddles: b.miniPuddles.length, onDeck: b.children.list.filter((o) => o.texture?.key === 'puke' && o.active).length, messes: b.messes.length, zoom: b.cameras.main.zoom, world: b.worldZoom(), green: b.guests.filter((g) => g.queasyIn !== undefined).length,
    text: b.ui.children.list.filter((o) => o.type === 'Text' && o.visible).map((o) => o.text).join(' | ') });`));
  check(!rs.on && rs.zoom === rs.world && rs.green === 0, `rough seas: ends on time, zooms back in, nobody's green (${rs.zoom})`);
  check(rs.puddles === 0 && rs.onDeck === rs.messes && rs.messes === after.messes, `rough seas: its puddles are gone, nothing to mop (${rs.onDeck} on deck, ${rs.messes} to mop)`);
  check(await boat(`return b.ui.sideWidgets.every((o) => o.visible);`), 'rough seas: the minimap and buttons come back');
  check(await boat(`return !!b.layer.getTileAt(b.bowCol() + 1, 6) && b.bowParts.every((o) => o.visible) && !b.squareHull.visible;`), 'rough seas: the bow is back');
  check(/made it to the rail/.test(rs.text) && /didn't make it/.test(rs.text), 'rough seas: the report counts the rail and the deck');
  await shot(page, 'minigame-seasick-end');
  await page.close();

  // Dev URL: straight into a mini-game.
  const direct = await openPage(browser, base, '?scene=Boat&minigame=seasick');
  let kindNow = null;
  for (let i = 0; i < 30 && !kindNow; i++) {
    await sleep(300);
    kindNow = await direct.evaluate(`window.__game.scene.getScene('Boat')?.miniGame?.kind ?? null`);
    if (!kindNow && (await direct.evaluate(`window.__game.scene.getScene('UI')?.busy`))) await direct.keyboard.press('Enter');
  }
  check(kindNow === 'seasick', `?scene=Boat&minigame=seasick starts it right away (${kindNow})`);
  await direct.close();
}

/** Whale sightings: simulate whole trips minute by minute; every trip gets whales, most get several. */
export async function sightings(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const r = await page.evaluate(() => {
    const b = window.__game.scene.getScene('Boat');
    const gs = window.__state;
    b.scene.pause(); // the real clock stays out of it
    b.endTrip = () => {};
    const counts = [];
    const firsts = [];
    for (let trip = 0; trip < 40; trip++) {
      gs.reset();
      b.quietSince = 0; b.whalesOut = null; b.encounter = null;
      let n = 0, busyUntil = -1, first = null;
      while (gs.minutes < gs.tripLengthMinutes) {
        if (gs.minutes < busyUntil) { gs.minutes++; continue; } // watching whales (~30 min encounter)
        b.tickMinute();
        if (b.whalesOut) {
          n++; first ??= gs.minutes;
          b.whalesOut = null; // spotted
          busyUntil = gs.minutes + 5 + 14; // ~5 min to reach the binoculars, then a 14-min encounter
        }
      }
      counts.push(n); firsts.push(first);
    }
    gs.reset();
    return { counts, firsts };
  });
  const min = Math.min(...r.counts), avg = r.counts.reduce((a, c) => a + c, 0) / r.counts.length;
  const lateFirst = Math.max(...r.firsts.map((f) => f ?? 999));
  check(min >= 10, `every simulated trip has at least 10 sightings (fewest: ${min}, average ${avg.toFixed(1)} over ${r.counts.length} trips)`);
  check(lateFirst <= 30, `the first sighting comes soon after leaving the harbor (latest first: minute ${lateFirst})`);
  await page.close();
}

/** A second trip (Summary → "Another trip!" → Title → board) starts with working controls. */
export async function newtrip(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${fn} })()`);
  const walks = async () => {
    const x0 = await boat(`return b.sam.x;`);
    await page.keyboard.down('ArrowLeft'); await sleep(400); await page.keyboard.up('ArrowLeft');
    return Math.abs((await boat(`return b.sam.x;`)) - x0) > 20;
  };
  await sleep(1500);
  check(await walks(), 'first trip: Sam walks');

  // End the trip: the captain's goodbye, then the trip report.
  await boat(`window.__state.minutes = window.__state.tripLengthMinutes - 1; b.tickMinute();`);
  await sleep(500);
  await page.keyboard.press('Enter');
  await sleep(800);
  check(await page.evaluate(`window.__game.scene.isActive('Summary')`), 'the trip ends in the trip report');
  await page.mouse.click(960 / 2, 540 - 40); // "Another trip!"
  await sleep(800);
  check(await page.evaluate(`window.__game.scene.isActive('Title')`), '"Another trip!" goes back to the title');
  await page.keyboard.press('e');
  await sleep(1500);
  const st = await boat(`return { busy: b.ui.busy, ready: b.ui.ready, minutes: window.__state.minutes };`);
  check(!st.busy && st.ready, `second trip: the UI isn't stuck busy (${JSON.stringify(st)})`);
  check(await walks(), 'second trip: Sam walks');
  await shot(page, 'newtrip-second');
  await page.close();
}

/**
 * Fin cards: every whale with measured fin/saddle data (src/data/finCards.ts) uses it, and its
 * side-view ID card is saved to .shots/fincards/<id>.png (plus a gallery) to compare by eye.
 */
export async function fincards(browser, base) {
  const fs = await import('node:fs');
  const page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const d = await page.evaluate(async () => {
    const art = await import('/src/art/whaleArt.ts');
    const { FIN_CARDS } = await import('/src/data/finCards.ts');
    const c = window.__catalog;
    const ids = Object.keys(FIN_CARDS);
    const missing = ids.filter((id) => !c.findWhale(id));
    const unused = ids.filter((id) => c.findWhale(id) && !c.getWhale(id).features.real?.side);
    const pngs = {};
    for (const id of ids) {
      if (!c.findWhale(id)) continue;
      const w = c.getWhale(id);
      const cv = document.createElement('canvas');
      cv.width = 72; cv.height = 70;
      art.paintIdView(cv.getContext('2d'), 'side', w.species, w.features, 0, 0, 72, 70);
      pngs[id] = cv.toDataURL('image/png');
    }
    // A gallery of the first 24, at 3x.
    const g = document.createElement('canvas');
    const list = ids.filter((id) => pngs[id]).slice(0, 24);
    g.width = 8 * 76; g.height = Math.ceil(list.length / 8) * 84;
    Object.assign(g.style, { position: 'fixed', left: '0', top: '0', width: `${g.width * 2}px`, height: `${g.height * 2}px`, imageRendering: 'pixelated', background: '#fff', zIndex: 10 });
    const ctx = g.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, g.width, g.height);
    list.forEach((id, i) => {
      const w = c.getWhale(id), x = (i % 8) * 76 + 2, y = Math.floor(i / 8) * 84 + 2;
      art.paintIdView(ctx, 'side', w.species, w.features, x, y, 72, 70);
      ctx.fillStyle = '#123'; ctx.font = '8px monospace'; ctx.fillText(id, x + 2, y + 79);
    });
    document.body.appendChild(g);
    return { n: ids.length, missing, unused, pngs };
  });
  check(d.missing.length === 0, `every fin card is a catalog whale (${d.missing.join(', ')})`);
  check(d.unused.length === 0, `every fin card is used (${d.unused.join(', ')})`);
  fs.mkdirSync('.shots/fincards', { recursive: true });
  for (const [id, url] of Object.entries(d.pngs)) fs.writeFileSync(`.shots/fincards/${id}.png`, Buffer.from(url.split(',')[1], 'base64'));
  await sleep(200);
  await shot(page, 'fincards-gallery');
  await page.close();
}

/**
 * Startup smoothness: frame times over the first seconds of a trip, plus the functions that
 * use the most CPU (from a profile) so a slow start points at its cause.
 */
export async function startup(browser, base) {
  const page = await browser.newPage();
  // A MacBook-sized window on a Retina screen, starting from the title like a player does.
  await page.setViewport({ width: 1440, height: 820, deviceScaleFactor: 2 });
  const cdp = await page.createCDPSession();
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await page.evaluateOnNewDocument(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (t) => { window.__frames.push([t, t - last]); last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await cdp.send('Profiler.start');
  await page.goto(`${base}/`);
  await sleep(2500);
  await page.keyboard.press('Space');
  await sleep(8000);
  const { profile } = await cdp.send('Profiler.stop');
  console.log('  renderer:', await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  }));
  const frames = await page.evaluate(() => window.__frames);
  // From pressing start on the title (2.5 s in), report long frames per second.
  const t0 = frames[0]?.[0] ?? 0;
  const late = frames.filter(([t]) => t - t0 > 2500);
  const long = late.filter(([, d]) => d > 34);
  const bySec = {};
  for (const [t, d] of late) {
    const s = Math.floor((t - t0) / 1000);
    bySec[s] = bySec[s] ?? { n: 0, max: 0 };
    bySec[s].n++; bySec[s].max = Math.max(bySec[s].max, Math.round(d));
  }
  console.log('  frames per second (count / worst ms):', Object.entries(bySec).map(([s, v]) => `${s}s:${v.n}/${v.max}`).join(' '));
  // Self time per function.
  const self = new Map();
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => {
    const n = byId.get(id), f = n.callFrame;
    const key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + (dt[i] ?? 0) / 1000);
  });
  const top = [...self.entries()].filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 12);
  console.log('  top CPU (ms):\n' + top.map(([k, v]) => `    ${v.toFixed(0).padStart(6)}  ${k}`).join('\n'));
  check(long.length <= 3, `no stutter after load (${long.length} frames over 34 ms in ${late.length})`);
  await page.close();
}

/**
 * Touchscreen controls on an emulated phone: the joystick walks Sam, the action button
 * interacts (tap) and mops (hold), the minimap opens the chart, and in photo mode a drag aims
 * while only the 📷 button shoots. On desktop none of it shows.
 */
export async function touch(browser, base) {
  // Desktop: no touch controls.
  let page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const desk = await page.evaluate(`(() => { const t = window.__game.scene.getScene('Touch'); return { enabled: window.__touch.enabled, button: t.button.visible }; })()`);
  check(!desk.enabled && !desk.button, `desktop shows no touch controls (${JSON.stringify(desk)})`);
  await page.close();

  const phone = { width: 844, height: 390, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
  page = await openPage(browser, base, '?scene=Boat', phone);
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${fn} })()`);
  const tscene = (fn) => page.evaluate(`(() => { const t = window.__game.scene.getScene('Touch'); ${fn} })()`);
  const ts = { tap: (x, y) => page.touchscreen.tap(x, y), touchStart: (x, y) => page.touchscreen.touchStart(x, y), touchMove: (x, y) => page.touchscreen.touchMove(x, y), touchEnd: () => page.touchscreen.touchEnd() };
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {};`);
  const ui = await tscene(`return { enabled: window.__touch.enabled, button: t.button.visible, x: t.button.x, y: t.button.y, zone: t.zone.visible };`);
  check(ui.enabled && ui.button && ui.zone, `a phone shows the joystick and the action button (${JSON.stringify(ui)})`);
  const res = await page.evaluate(`(() => { const c = document.querySelector('canvas'); return { canvas: c.width + 'x' + c.height, css: c.clientWidth + 'x' + c.clientHeight }; })()`);
  check(res.canvas === `${phone.width * phone.deviceScaleFactor}x${phone.height * phone.deviceScaleFactor}` && res.css === `${phone.width}x${phone.height}`, `the canvas uses every device pixel, without stretching (${JSON.stringify(res)})`);
  await shot(page, 'touch-boat');

  // Joystick: thumb down in the lower left, push right.
  await boat(`b.sam.setPosition(20 * ${TILE} + 16, 4 * ${TILE} + 28);`);
  const x0 = await boat(`return b.sam.x;`);
  await ts.touchStart(110, 300);
  for (let i = 1; i <= 5; i++) { await ts.touchMove(110 + i * 14, 300); await sleep(16); }
  await sleep(600);
  const mid = await boat(`return { x: b.sam.x, jx: window.__touch.x };`);
  await shot(page, 'touch-joystick');
  await ts.touchEnd();
  await sleep(150);
  const x1 = await boat(`return b.sam.x;`);
  await sleep(300);
  const x2 = await boat(`return b.sam.x;`);
  check(mid.x - x0 > 20 && mid.jx > 0.9, `dragging the joystick right walks Sam right (${Math.round(x0)} → ${Math.round(mid.x)}, stick ${mid.jx.toFixed(2)})`);
  check(x2 === x1, 'letting go stops her');

  // Action button: chat with the captain.
  await boat(`b.messes.forEach((m) => m.destroy()); b.messes = []; b.sam.setPosition(b.captain.x, b.captain.y + 10);`);
  await sleep(200);
  const label = await page.evaluate(`window.__touch.label`);
  await shot(page, 'touch-label');
  await ts.tap(ui.x, ui.y);
  await sleep(500);
  const busy = await page.evaluate(`window.__game.scene.getScene('UI').busy`);
  check(label === 'Chat with Tyson' && busy, `the button shows and does the interaction (${JSON.stringify({ label, busy })})`);
  await shot(page, 'touch-captain');
  await page.close();

  // Holding the button mops up a mess.
  page = await openPage(browser, base, '?scene=Boat', phone);
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {};
    b.messes.forEach((m) => m.destroy()); b.messes = []; b.sam.setPosition(20 * ${TILE} + 16, 4 * ${TILE} + 28); b.spawnPuke(b.sam.x, b.sam.y);`);
  await sleep(300);
  await ts.touchStart(ui.x, ui.y);
  await sleep(700);
  const halfway = await boat(`return b.messes.length;`);
  // (The software GPU runs the game slowly here, so give the 1.5 s hold some slack.)
  for (let i = 0; i < 25 && (await boat(`return b.messes.length;`)) > 0; i++) await sleep(200);
  await ts.touchEnd();
  await sleep(200);
  const after = await boat(`return b.messes.length;`);
  check(halfway === 1 && after === 0, `holding the button mops up the mess (${halfway} → ${after})`);

  // Tap the minimap → chart; tap again → back to the boat.
  const mm = await page.evaluate(`(() => { const c = window.__game.scene.getScene('UI').cameras.main, z = c.zoom * window.__game.scale.zoom; return { x: (870 - c.worldView.x) * z, y: (119 - c.worldView.y) * z }; })()`);
  await sleep(1200); // let the toasts clear
  await ts.tap(mm.x, mm.y);
  await sleep(500);
  const chartOpen = await page.evaluate(`window.__game.scene.isActive('Chart')`);
  await shot(page, 'touch-chart');
  await ts.tap(400, 200);
  await sleep(400);
  const chartClosed = await page.evaluate(`!window.__game.scene.isActive('Chart') && window.__game.scene.isActive('Boat')`);
  check(chartOpen && chartClosed, `tapping the minimap opens the chart, a tap closes it (${chartOpen}, ${chartClosed})`);
  await page.close();

  // Dialog answers on touch: the first tap highlights, a second tap on the same one picks it.
  page = await openPage(browser, base, '?scene=Boat', phone);
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {};`);
  const choicesAt = () => page.evaluate(`(() => {
    const ui = window.__game.scene.getScene('UI'), c = ui.cameras.main, z = c.zoom * window.__game.scale.zoom;
    const texts = ui.children.list.filter((o) => o.type === 'Text' && o.input && o.input.enabled && o.visible && o.name !== 'music-toggle');
    const hint = ui.children.list.find((o) => o.type === 'Text' && o.text === 'Tap again to choose');
    return { pts: texts.map((t) => { const b = t.getBounds(); return { x: (b.centerX - c.worldView.x) * z, y: (b.centerY - c.worldView.y) * z, color: t.style.color }; }), hint: !!hint?.visible };
  })()`);
  await page.evaluate(`window.__pick = undefined; window.__game.scene.getScene('UI').dialog([{ speaker: 'Guest', text: 'Pick one?' }], ['First answer', 'Second answer']).then((i) => (window.__pick = i)); null;`);
  await sleep(500);
  let ch = await choicesAt();
  await ts.tap(ch.pts[1].x, ch.pts[1].y);
  await sleep(300);
  const afterOne = { pick: await page.evaluate(`window.__pick`), ...(await choicesAt()) };
  await shot(page, 'touch-dialog-highlight');
  await ts.tap(afterOne.pts[1].x, afterOne.pts[1].y);
  await sleep(300);
  const pick = await page.evaluate(`window.__pick`);
  check(afterOne.pick === undefined && afterOne.hint && afterOne.pts[1].color === '#f2b134' && pick === 1,
    `a dialog answer: first tap highlights it (still open, hint shown), second tap picks it (${JSON.stringify({ first: afterOne.pick ?? 'open', hint: afterOne.hint, lit: afterOne.pts[1].color, pick })})`);
  await page.close();

  // Photo mode: drag to aim, only the 📷 button shoots.
  page = await openPage(browser, base, '?scene=Photo&whaleId=J27', phone);
  await sleep(1200);
  const photo = (fn) => page.evaluate(`(() => { const s = window.__game.scene.getScene('Photo'); ${fn} })()`);
  const st0 = await photo(`return { x: s.viewfinder.x, y: s.viewfinder.y, shots: s.shotsLeft, zoom: s.cameras.main.zoom * window.__game.scale.zoom };`);
  await ts.touchStart(300, 200);
  for (let i = 1; i <= 6; i++) { await ts.touchMove(300 + i * 10, 200 + i * 5); await sleep(16); }
  await ts.touchEnd();
  await sleep(150);
  const st1 = await photo(`return { x: s.viewfinder.x, y: s.viewfinder.y, shots: s.shotsLeft };`);
  const want = { x: 60 / st0.zoom, y: 30 / st0.zoom };
  check(Math.abs(st1.x - st0.x - want.x) < 3 && Math.abs(st1.y - st0.y - want.y) < 3, `dragging moves the viewfinder by the drag (${Math.round(st1.x - st0.x)},${Math.round(st1.y - st0.y)} expected ${Math.round(want.x)},${Math.round(want.y)})`);
  check(st1.shots === st0.shots, `a drag or tap doesn't take a photo (${st0.shots} → ${st1.shots})`);
  const btn = await tscene(`return { x: t.button.x, y: t.button.y, visible: t.button.visible, icon: t.cameraIcon.visible && t.cameraIcon.x === t.button.x && t.cameraIcon.y === t.button.y };`);
  await shot(page, 'touch-photo');
  await ts.tap(btn.x, btn.y);
  await sleep(300);
  const st2 = await photo(`return { shots: s.shotsLeft };`);
  check(btn.visible && btn.icon, 'the shutter button shows a camera icon, centered on the button');
  check(st2.shots === st0.shots - 1, `the shutter button takes a photo (${st0.shots} → ${st2.shots})`);
  await page.close();

  // Fullscreen: when the browser's toolbars slide away the screen gets taller, and the canvas
  // must grow with it (it used to stay at the old size). The first tap asks for fullscreen.
  page = await openPage(browser, base, '', { ...phone, height: 300 });
  await sleep(1500);
  const size = () => page.evaluate(`(() => { const c = document.querySelector('canvas'); return { w: c.clientWidth, h: c.clientHeight, game: Math.round(window.__game.scale.height * window.__game.scale.zoom) }; })()`);
  const short = await size();
  await page.setViewport({ ...phone, height: 390 });
  await sleep(1000);
  const tall = await size();
  check(short.h === 300 && tall.h === 390 && tall.game === 390, `the canvas grows with the screen when the toolbars hide (${short.h} → ${tall.h}, game ${tall.game})`);
  const fsBefore = await page.evaluate(`(() => ({ fs: !!document.fullscreenElement, button: window.__game.scene.getScene('Touch').fsButton.visible }))()`);
  await ts.tap(422, 200); // "TAP TO BOARD"
  await sleep(800);
  const fsAfter = await page.evaluate(`(() => ({ fs: !!document.fullscreenElement, button: window.__game.scene.getScene('Touch').fsButton.visible, boat: window.__game.scene.isActive('Boat') }))()`);
  check(!fsBefore.fs && fsBefore.button && fsAfter.fs && !fsAfter.button && fsAfter.boat, `the first tap boards the boat and goes fullscreen; the fullscreen button hides (${JSON.stringify({ fsBefore, fsAfter })})`);
  await shot(page, 'touch-fullscreen');
  await page.close();
}

/**
 * Phones: every screen on several real phone sizes and pixel densities (landscape), including
 * Android with its browser toolbar showing. Saves .shots/mobile/<phone>-<screen>.png at the
 * phone's real resolution (so blurry or blocky text shows up as it would on the phone) and
 * checks that no text is cut off at the screen edge and that text isn't too small to read.
 */
export const PHONES = {
  'iphone-se': { width: 667, height: 375, deviceScaleFactor: 2 },
  'iphone-15': { width: 852, height: 393, deviceScaleFactor: 3 },
  'pixel-7': { width: 915, height: 412, deviceScaleFactor: 2.625 },
  'pixel-7-toolbar': { width: 915, height: 340, deviceScaleFactor: 2.625 },
  'galaxy-s9': { width: 740, height: 360, deviceScaleFactor: 3 },
};
/** Smallest text (in CSS px on the phone) that counts as readable. */
const MIN_TEXT_PX = 7.5;

/** In-page: every visible text of a scene, in screen (CSS) px, with its on-screen font size. */
const MEASURE = `(sceneKey) => {
  const s = window.__game.scene.getScene(sceneKey);
  const cam = s.cameras.main;
  const css = window.__game.scale.zoom; // canvas px → CSS px (phones render at device density)
  const z = cam.zoom * css;
  const out = [];
  const walk = (list, scale) => {
    for (const o of list) {
      if (!o.visible || o.alpha === 0) continue;
      if (o.type === 'Container') { walk(o.list, scale * o.scaleX); continue; }
      if (o.type !== 'Text' || !o.text.trim()) continue;
      const b = o.getBounds();
      out.push({
        scene: sceneKey, text: o.text.slice(0, 40).replace(/\\n/g, ' '), map: o.name === 'map-label',
        x0: (b.x - cam.worldView.x) * z, y0: (b.y - cam.worldView.y) * z,
        x1: (b.right - cam.worldView.x) * z, y1: (b.bottom - cam.worldView.y) * z,
        px: parseFloat(o.style.fontSize) * o.scaleY * scale * z,
      });
    }
  };
  walk(s.children.list, 1);
  return out;
}`;

export async function mobile(browser, base) {
  const only = process.env.PHONE; // PHONE=pixel-7 npm run verify -- mobile
  const { mkdir } = await import('node:fs/promises');
  await mkdir(`${OUT}/mobile`, { recursive: true });
  const report = {};
  for (const [name, vp] of Object.entries(PHONES)) {
    if (only && only !== name) continue;
    const phone = { ...vp, hasTouch: true, isMobile: true };
    const texts = [];
    const grab = async (page, screen, scenes) => {
      await shot(page, `mobile/${name}-${screen}`);
      for (const k of scenes) texts.push(...(await page.evaluate(`(${MEASURE})('${k}')`)).map((t) => ({ ...t, screen })));
    };
    const visit = async (query, screen, scenes, setup, wait = 1500, opts = {}) => {
      const page = await openPage(browser, base, query, phone, opts);
      await sleep(wait);
      if (setup) {
        await page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); const ui = window.__game.scene.getScene('UI'); ${setup} })()`);
        await sleep(700);
      }
      await grab(page, screen, scenes);
      await page.close();
    };
    const quiet = `b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {};`;
    // iPhones have no Fullscreen API, so their title screen shows the Home Screen tip.
    await visit('', 'title', ['Title'], null, 1500, { iphone: name.startsWith('iphone') });
    const tip = texts.some((t) => t.screen === 'title' && t.text.startsWith('Fullscreen: tap Share'));
    check(tip === name.startsWith('iphone'), `${name}: Home Screen tip ${tip ? 'shown' : 'hidden'} on the title`);
    await visit('?scene=Boat', 'boat', ['UI'], `${quiet} b.sam.setPosition(b.captain.x, b.captain.y + 10);`);
    // The guest question with the most text, and the captain's pun with its comebacks.
    await visit('?scene=Boat', 'question', ['UI'], `${quiet}
      const q = window.__questions.reduce((a, q) => (q.question + q.correct.text + q.sassy.text).length > (a.question + a.correct.text + a.sassy.text).length ? q : a);
      ui.dialog([{ speaker: q.asker, text: '"' + q.question + '"' }], [q.correct.text, q.sassy.text]);`);
    await visit('?scene=Boat', 'pun', ['UI'], `${quiet} b.captainPun(false);`);
    await visit('?scene=Boat', 'minigame', ['UI'], `${quiet} b.encounter = null; b.offerMiniGame();`);
    await visit('?scene=Boat', 'binoculars', ['UI'], `${quiet} b.setBinoculars(true);`);
    await visit('?scene=Boat', 'chart', ['Chart'], `${quiet} b.openChart();`);
    await visit('?scene=Photo&whaleId=J27', 'photo', ['Photo']);
    await visit('?scene=Identify&whaleId=J27&quality=0.8', 'identify', ['Identify']);
    await visit('?scene=Identify&whaleId=BCY0324&quality=0.9&view=fluke', 'identify-fluke', ['Identify'], null, 4500);
    // The orca steps: counting, a family's page in the guide, the reveal.
    const idS = `const s = window.__game.scene.getScene('Identify');`;
    await visit('?scene=Identify&whaleId=J27&quality=0.8', 'identify-count', ['Identify'], `${idS} s.answerEcotype('srkw'); s.countStep();`);
    await visit('?scene=Identify&whaleId=J27&quality=0.8', 'identify-family-page', ['Identify'], `${idS} s.answerEcotype('srkw'); s.familyPage(s.whale.catalog.group);`);
    await visit('?scene=Identify&whaleId=J27&quality=0.8', 'identify-reveal', ['Identify'], `${idS} s.answerEcotype('srkw'); s.guessFamily(s.whale.catalog.group); s.pick = { index: 0, whale: s.photos[0].whales[0] }; const w = window.__catalog.getWhale('J27'); s.reveal(w, w, 'side');`);
    await visit('?scene=Summary', 'summary', ['Summary']);
    // How to play, every page, and the pause menu.
    for (let i = 0; i < 6; i++) {
      await visit('', `help-${i + 1}`, ['Help'], `const t = window.__game.scene.getScene('Title'); t.scene.launch('Help', { from: 'Title', page: ${i} }); t.scene.pause();`);
    }
    await visit('?scene=Boat', 'menu', ['Menu'], `${quiet} b.openMenu();`);
    // The trip report with a full set of prints and long captions (stand-in frames).
    await visit('?scene=Summary', 'summary-photos', ['Summary'], `import('/src/state/GameState.ts').then(({ GameState }) => {
      const tex = window.__game.textures;
      for (let i = 0; i < 6; i++) {
        const k = 'shot-99-' + i;
        if (!tex.exists(k)) tex.addDynamicTexture(k, 400, 291).fill(0x3a7ca5 + i * 0x101010).render();
        GameState.keepHighlight({ key: k, caption: i % 2 ? 'Colin riding a breaching whale (T137A ID\\'d!)' : 'A harbor seal, launched by orcas', score: 50 - i });
      }
      GameState.log.push('Photographed a Bigg\\'s hunt: seal launch', 'A seasick guest made it to the rail', 'Earned a shot back');
      window.__game.scene.getScene('Summary').scene.restart();
    });`);
    // The Christmas gift: the question (with its answer box) and the opened gift.
    const gift = { gift: await testGift() };
    await visit('?scene=Gift', 'gift', ['Gift'], null, 1500, gift);
    await visit('?scene=Gift', 'gift-open', ['Gift'], `const el = document.getElementById('gift-answer');
      el.value = '${TEST_GIFT.answer}'; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));`, 1500, gift);

    // Cut off: any text reaching past the screen edge (1 px slack for rounding).
    const cut = texts.filter((t) => t.x0 < -1 || t.y0 < -1 || t.x1 > vp.width + 1 || t.y1 > vp.height + 1);
    check(cut.length === 0, `${name}: no text cut off at the screen edges (${cut.length}${cut.length ? ': ' + cut.slice(0, 4).map((t) => `${t.screen} "${t.text}"`).join(', ') : ''})`);
    // (Place names on the chart are part of the map art and only grow a little.)
    const small = texts.filter((t) => t.px < MIN_TEXT_PX && !t.map);
    const minPx = Math.min(...texts.filter((t) => !t.map).map((t) => t.px));
    check(small.length === 0, `${name}: all text at least ${MIN_TEXT_PX} px on screen (smallest ${minPx.toFixed(1)} px; ${small.length} too small${small.length ? ': ' + [...new Set(small.map((t) => `${t.screen} "${t.text}"`))].slice(0, 4).join(', ') : ''})`);
    report[name] = { texts: texts.length, minPx: +minPx.toFixed(1) };
  }
  console.log(`  phones: ${JSON.stringify(report)}`);
}

// ---------------------------------------------------------------------------
// The Christmas gift
// ---------------------------------------------------------------------------

/** A stand-in gift, sealed with the game's own crypto (fewer rounds, so tests are quick). */
const TEST_GIFT = { question: 'What does the captain love more than puns?', answer: 'Test Answer', url: 'https://example.com/test-gift', message: 'A test gift message.' };
let sealedTestGift = null;
async function testGift() {
  if (!sealedTestGift) {
    const { sealGift } = await import('../../src/gift/crypto.ts');
    sealedTestGift = await sealGift(TEST_GIFT.question, [TEST_GIFT.answer], JSON.stringify({ url: TEST_GIFT.url, message: TEST_GIFT.message }), 2000);
  }
  return sealedTestGift;
}

/**
 * The first five trips on a device are curated, and the fifth ends with the gift. The gift link
 * is only in the build encrypted; the right answer (in any case/spacing) opens it.
 */
export async function gift(browser, base) {
  const { readFile } = await import('node:fs/promises');
  const { execFileSync } = await import('node:child_process');
  const { ROOT } = await import('./lib.mjs');

  // Nothing readable in the repo.
  const sealedSrc = await readFile(`${ROOT}/src/data/gift.ts`, 'utf8');
  check(!/https?:\/\//.test(sealedSrc), 'the committed gift file has no plain link in it');
  let ignored = false;
  try { execFileSync('git', ['check-ignore', '-q', 'gift.local.json'], { cwd: ROOT }); ignored = true; } catch { /* not ignored */ }
  check(ignored, 'gift.local.json (the real link and answers) is gitignored');

  const sealed = await testGift();
  const fresh = { fresh: true, gift: sealed };
  const scene = (page, key, fn) => page.evaluate(`(() => { const s = window.__game.scene.getScene('${key}'); ${fn} })()`);
  const active = (page) => page.evaluate(`window.__game.scene.getScenes(true).map((s) => s.sys.settings.key)`);
  const quiet = `s.randomEvent = () => {}; s.maybeStroll = () => {}; s.scheduleRandomEvent = () => {};`;
  /** Press Enter until `done()` (a dialog line at a time). */
  const pressUntil = async (page, done, max = 12) => {
    for (let i = 0; i < max && !(await done()); i++) { await page.keyboard.press('Enter'); await sleep(450); }
    return done();
  };

  // Curated trips: the scripted whale is the first one spotted.
  const scripted = [];
  for (const n of [1, 2, 6]) {
    const page = await openPage(browser, base, `?scene=Boat&resetSave&trip=${n}`, undefined, fresh);
    await sleep(1500);
    const script = await scene(page, 'Boat', `${quiet} return s.script && { whaleId: s.script.whaleId, species: s.script.species, hunt: !!s.script.hunt };`);
    let met = null, hunted = null;
    if (script) {
      await scene(page, 'Boat', `s.whalesOut = { species: '${script.species}', expiresAt: 9999 }; s.spotted(100, 100); return null;`);
      await pressUntil(page, () => scene(page, 'Boat', 'return !!s.encounter;'));
      met = await scene(page, 'Boat', 'return s.encounter?.whale?.id ?? null;');
      if (script.hunt) {
        await scene(page, 'Boat', 's.openCamera(); return null;');
        for (let i = 0; i < 40 && !hunted; i++) { await sleep(1000); hunted = await scene(page, 'Photo', 'return s.hunted;'); }
      }
    }
    scripted.push({ n, script: script?.whaleId ?? null, met, hunted });
    await page.close();
  }
  const [t1, t2, t6] = scripted;
  check(t1.script === 'J35' && t1.met === 'J35', `trip 1's first sighting is J35 (${JSON.stringify(t1)})`);
  check(t2.script === 'T65A' && t2.met === 'T65A' && t2.hunted === true, `trip 2: the T65As, and they hunt (${JSON.stringify(t2)})`);
  check(t6.script === null, `trip 6 is random again (${JSON.stringify(t6)})`);

  // The 4th trip ends normally.
  let page = await openPage(browser, base, '?scene=Boat&resetSave&trip=4', undefined, fresh);
  await sleep(1500);
  await scene(page, 'Boat', `${quiet} s.endTrip(); return null;`);
  const fourth = await pressUntil(page, async () => (await active(page)).includes('Summary'));
  check(fourth && !(await active(page)).includes('Gift'), 'the 4th trip ends in the trip report, no gift');
  await page.close();

  // The 5th trip ends with the captain's surprise and the gift.
  page = await openPage(browser, base, '?scene=Boat&resetSave&trip=5', undefined, fresh);
  await sleep(1500);
  await scene(page, 'Boat', `${quiet} s.endTrip(); return null;`);
  const surprised = await pressUntil(page, async () => (await active(page)).includes('Gift'), 16);
  await sleep(800);
  const q = await scene(page, 'Gift', `return { state: s.state, input: !!document.getElementById('gift-answer') };`);
  check(surprised && q.state === 'question' && q.input, `the 5th trip ends with the gift question (${JSON.stringify(q)})`);
  await shot(page, 'gift-question');

  await page.focus('#gift-answer');
  await page.keyboard.type('the seals');
  await page.keyboard.press('Enter');
  let st = null;
  for (let i = 0; i < 20 && st?.state !== 'wrong'; i++) { await sleep(200); st = await scene(page, 'Gift', 'return { state: s.state, url: s.url };'); }
  check(st.state === 'wrong' && st.url === null, `a wrong answer doesn't open it (${JSON.stringify(st)})`);
  await shot(page, 'gift-wrong');

  await page.evaluate(`document.getElementById('gift-answer').value = ''`);
  await page.focus('#gift-answer');
  await page.keyboard.type('  test ANSWER! ');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 25 && st?.state !== 'open'; i++) { await sleep(200); st = await scene(page, 'Gift', `return { state: s.state, url: s.url, qr: !!s.children.getByName('gift-qr'), input: !!document.getElementById('gift-answer') };`); }
  await sleep(500);
  st = await scene(page, 'Gift', `return { state: s.state, url: s.url, qr: !!s.children.getByName('gift-qr'), input: !!document.getElementById('gift-answer') };`);
  check(st.state === 'open' && st.url === TEST_GIFT.url && st.qr && !st.input, `the right answer (any case or spacing) opens the gift, with its QR code (${JSON.stringify(st)})`);
  await shot(page, 'gift-open');
  const saved = await page.evaluate(`({ trips: localStorage.getItem('ww-trips-done'), gift: localStorage.getItem('ww-gift-unlocked'), all: JSON.stringify(localStorage) })`);
  check(saved.trips === '5' && saved.gift === '1' && !saved.all.includes('example.com'), `the save has the trip count and an unlocked flag, never the link (${JSON.stringify({ trips: saved.trips, gift: saved.gift })})`);
  await page.close();

  // Afterwards the title screen has a gift button.
  page = await openPage(browser, base, '', undefined, fresh);
  await sleep(1500);
  const button = await scene(page, 'Title', `return !!s.children.getByName('gift-button');`);
  check(button, 'the title screen offers the gift again once it is unlocked');
  await shot(page, 'gift-title');
  await page.evaluate(`localStorage.clear()`);
  await page.close();
}

/** Sam, Colin and the captain (all six frames) at 4x, to eyeball: .shots/characters.png */
export async function characters(browser, base) {
  const page = await openPage(browser, base, '', { width: 1200, height: 760 });
  await sleep(1500);
  const keys = await page.evaluate(() => {
    const game = window.__game;
    const keys = ['sam', 'colin', 'captain'].filter((k) => game.textures.exists(k));
    const zoom = 4, gap = 16;
    const sheets = keys.map((k) => game.textures.get(k).getSourceImage());
    const out = document.createElement('canvas');
    out.width = sheets[0].width * zoom;
    out.height = sheets.length * (sheets[0].height * zoom + gap);
    const c = out.getContext('2d');
    c.imageSmoothingEnabled = false;
    sheets.forEach((src, i) => c.drawImage(src, 0, i * (src.height * zoom + gap), src.width * zoom, src.height * zoom));
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#9fb8c6;padding:8px';
    wrap.append(out);
    document.body.append(wrap);
    return keys;
  });
  check(keys.includes('colin'), `Colin's sheet exists (${keys.join(', ')})`);
  await shot(page, 'characters');
  await page.close();

  // The guests: 24 looks, front view, in a lineup (.shots/characters-guests.png).
  const p2 = await openPage(browser, base, '', { width: 1280, height: 360 });
  await sleep(1500);
  const n = await p2.evaluate(() => {
    const game = window.__game;
    const keys = [];
    for (let i = 0; game.textures.exists(`guest${i}`); i++) keys.push(`guest${i}`);
    const zoom = 3, per = 12, w = 32 * zoom, h = 48 * zoom;
    const out = document.createElement('canvas');
    out.width = per * (w + 8);
    out.height = Math.ceil(keys.length / per) * (h + 8);
    const c = out.getContext('2d');
    c.imageSmoothingEnabled = false;
    keys.forEach((k, i) => c.drawImage(game.textures.get(k).getSourceImage(), 0, 0, 32, 48, (i % per) * (w + 8), Math.floor(i / per) * (h + 8), w, h));
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#9fb8c6;padding:8px';
    wrap.append(out);
    document.body.append(wrap);
    return keys.length;
  });
  check(n >= 20, `there are plenty of guest looks (${n})`);
  await shot(p2, 'characters-guests');
  await p2.close();

  // On the boat, nobody has a twin.
  const p3 = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const g = await p3.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); const t = b.guests.map((g) => g.sprite.texture.key); return { n: t.length, unique: new Set(t).size }; })()`);
  check(g.n >= 12 && g.unique === g.n, `every guest on the boat looks different (${g.unique} looks for ${g.n} guests)`);
  await p3.close();
}

/** Colin: a snack for Sam, a repair, a cannonball off the boat, and the photo gags. */
export async function colin(browser, base) {
  let page = await openPage(browser, base, '?scene=Boat', undefined, { colin: true });
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); const ui = window.__game.scene.getScene('UI'); ${fn} })()`);
  const texts = () => boat(`return (function all(list) { return list.flatMap((o) => o.type === 'Container' ? all(o.list) : o.type === 'Text' && o.visible ? [o.text] : []); })(ui.children.list);`);
  const waitFor = async (expr, ms = 10000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(150)) if (await boat(`return !!(${expr});`)) return true;
    return false;
  };
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {}; b.colinNextAt = 1e9;
    b.sam.setPosition(5 * ${TILE} + 16, 6 * ${TILE} + 28);`);

  // Messages: a busy moment never fills the screen. At most 3 at once on a desktop, no
  // repeats, and flavor ("minor") lines are skipped while something else is showing.
  const msgs = await boat(`['One', 'Two', 'Two', 'Three', 'Four', 'Five'].forEach((m) => ui.toast(m)); ui.toast('Flavor', true);
    return ui.children.list.filter((o) => o.type === 'Text' && o.depth === 10000 && o.active).map((o) => o.text);`);
  check(msgs.join() === 'Three,Four,Five', `only the latest 3 messages show, no repeats or flavor on top (${msgs.join(', ')})`);
  await sleep(2500);

  // A snack: up through the hatch, over to Sam, and a dialog.
  await boat(`b.colinVisit('snack');`);
  await sleep(350);
  await shot(page, 'colin-hatch');
  const talked = await waitFor('ui.busy', 15000);
  await sleep(1200);
  const t = await texts();
  check(talked && t.includes('COLIN'), `Colin comes up from the hatch and brings Sam a snack (${t.find((x) => x.length > 30)?.slice(0, 60)}…)`);
  await shot(page, 'colin-snack');
  for (let i = 0; i < 3 && (await boat('return ui.busy;')); i++) { await page.keyboard.press('Enter'); await sleep(500); }
  await page.keyboard.down('ArrowRight');
  await sleep(250);
  const vx = await boat('return b.sam.body.velocity.x;');
  await page.keyboard.up('ArrowRight');
  check(Math.round(vx) === Math.round(75 * 2 * 1.35), `eating it gives Sam a sugar rush (${Math.round(vx)} px/s)`);
  check(await waitFor(`b.colinMode === 'away' && !b.colin.visible`, 20000), 'then he goes back down the hatch');

  // A repair: the head is dirty, he deals with it (Sam gets no points for it).
  await boat(`b.dirtyHead(); b.sam.setPosition(10 * ${TILE} + 16, 5 * ${TILE} + 28);`);
  await page.evaluate(async () => {
    const { FIXES } = await import('/src/data/colin.ts');
    const b = window.__game.scene.getScene('Boat');
    const fix = FIXES.find((f) => f.effect === 'head');
    const job = b.colinAppear();
    b.time.delayedCall(500, () => b.colinWalk(fix.stand, 88, () => b.colinWork(job, fix)));
  });
  check(await waitFor(`b.colinTile.x === 8 && b.colinTile.y === 4 && b.colinMode === 'busy'`, 15000), 'he walks into the head to fix it');
  await sleep(1400);
  await shot(page, 'colin-fix');
  check(await waitFor('!b.headDirty', 6000), 'and the head is clean afterwards');
  await waitFor(`b.colinMode === 'away'`, 20000);

  // The cannonball: an encounter off the port rail, and he goes in.
  await boat(`b.sam.setPosition(20 * ${TILE} + 16, 1 * ${TILE} + 28); b.startEncounter('biggs', 'port', 'T137A'); b.colinDive('ride');`);
  await sleep(1700);
  await shot(page, 'colin-run');
  check(await waitFor(`b.colinMode === 'swimming' && b.colinSwimmer && b.colinSwimmer.y < 0`, 12000), 'Colin runs to the port rail and jumps in with the whales');
  await sleep(1200);
  await shot(page, 'colin-overboard');
  await boat('b.openCamera();');
  const photo = (fn) => page.evaluate(`(() => { const p = window.__game.scene.getScene('Photo'); ${fn} })()`);
  await sleep(1500);
  check(await photo('return !!p.colin && p.colin.gag === "ride";'), 'the photos have Colin in them');
  await shot(page, 'colin-swim');
  const waitPhoto = async (expr, ms) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(80)) if (await photo(`return !!(${expr});`)) return true;
    return false;
  };
  const riding = await waitPhoto(`p.colin.state === 'on' && (p.time.now - p.whales[0].t0) / p.whales[0].dur > 0.38`, 15000);
  await shot(page, 'colin-ride');
  // On the whale: his seat is on the whale's body, not floating off it.
  const onWhale = await photo(`const w = p.whales[0].img.getBounds(), c = p.colin.img; return w.contains(c.x, c.y);`);
  check(riding && onWhale, `he rides the breach, sitting on the whale (${JSON.stringify({ riding, onWhale })})`);
  await photo(`p.viewfinder.setPosition(p.colin.img.getBounds().centerX, p.colin.img.getBounds().centerY); p.snap();`);
  const log = await page.evaluate(async () => (await import('/src/state/GameState.ts')).GameState.log);
  check(log.some((l) => l.includes('Colin riding')), 'a photo of it gets the Colin bonus');
  await sleep(300);
  await shot(page, 'colin-ride-photo');
  check(await waitPhoto(`p.colin.state === 'swim'`, 5000), 'he gets thrown off and goes back to treading water');
  await page.close();

  // The spy-hop: arms up on the whale's nose, SeaWorld style.
  page = await openPage(browser, base, '?scene=Photo&whaleId=K36&colin=trainer', undefined, { colin: true });
  const p2 = (fn) => page.evaluate(`(() => { const p = window.__game.scene.getScene('Photo'); ${fn} })()`);
  let up = false;
  for (const t0 = Date.now(); Date.now() - t0 < 16000 && !up; await sleep(80)) {
    up = await p2(`return !!p && !!p.colin && p.colin.state === 'on' && (p.time.now - p.whales[0].t0) / p.whales[0].dur > 0.4;`);
  }
  await shot(page, 'colin-trainer');
  // His feet on the tip of the nose: the middle of the whale's topmost row of pixels.
  const pose = await p2(`const w = p.whales[0], c = p.colin.img, n = p.noseOf(w.up.key);
    const noseX = w.img.x + (n.col - w.up.originX * w.up.w) * 2 * (w.img.flipX ? -1 : 1), noseY = w.img.y + n.row * 2;
    return { dx: Math.round(Math.abs(c.x - noseX)), dy: Math.round(Math.abs(c.y - noseY)) };`);
  check(up && pose.dx <= 2 && pose.dy <= 2, `he stands on the tip of the spy-hopping whale's nose (${JSON.stringify({ up, ...pose })})`);
  await page.close();

  // Where you can see him: with Sam up at the bow (the stern hatch is off screen), his repairs,
  // his dive and his climb back aboard all happen on screen or just off it.
  page = await openPage(browser, base, '?scene=Boat', undefined, { colin: true });
  await sleep(1500);
  await boat(`b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {}; b.colinNextAt = 1e9;
    b.sam.setPosition(38 * ${TILE} + 16, 6 * ${TILE} + 28);`);
  await sleep(500);
  check(await boat('return b.offScreen({ x: 4, y: 10 }) > 0;'), 'the hatch is off screen with Sam at the bow');
  const far = [];
  for (let i = 0; i < 6; i++) {
    await boat(`b.colinMode = 'away'; b.colin.setVisible(false); b.colinVisit('fix');`);
    await sleep(600);
    const d = await boat(`const t = b.colinPath[b.colinPath.length - 1]?.tile ?? b.colinTile; return { t, d: b.offScreen(t) };`);
    if (d.d > TILE) far.push(`${d.t.x},${d.t.y}`);
  }
  check(far.length === 0, `his repair jobs are on screen (${6 - far.length}/6; off: ${far.join(' ') || 'none'})`);
  await boat(`b.colinJob++; b.colinMode = 'away'; b.colin.setVisible(false); b.colinDove = false;
    b.startEncounter('srkw', 'port', 'J26'); b.encounter.sprites.forEach((s) => s.x = 3 * ${TILE}); b.colinDive('ride');`);
  await sleep(600);
  // (The rail is the deck's edge: with Sam mid-deck it can sit just above the view, so rail spots
  // must be on screen left to right and within a couple of tiles up or down.)
  const railCheck = (t) => `const v = b.cameras.main.worldView, x = ${t}.x * ${TILE} + 16; return { t: ${t}, inX: x > v.x && x < v.right, d: b.offScreen(${t}) };`;
  const dive = await boat(`const tt = b.colinPath[b.colinPath.length - 1].tile; ${railCheck('tt')}`);
  check(dive.inX && dive.d <= 2 * TILE, `he goes over the rail on screen, not by whales at the far stern (${dive.t.x},${dive.t.y})`);
  await boat(`b.colinSplashdown(); b.endEncounter();`);
  await sleep(6600);
  const back = await boat(`const tt = b.colinTile; const r = (() => { ${railCheck('tt')} })(); return { ...r, vis: b.colin.visible };`);
  check(back.vis && back.inX && back.d <= 2 * TILE, `he climbs back aboard where you can see him (${back.t.x},${back.t.y})`);
  await shot(page, 'colin-back-aboard');
  await page.close();
}

/** In-page: a saved photo texture (a DynamicTexture) as a PNG data URL. */
const SHOT_PNG = `(key) => new Promise((res) => window.__game.textures.get(key).snapshot((img) => res(img.src)))`;
async function saveShot(page, key, name) {
  const { writeFile } = await import('node:fs/promises');
  const url = await page.evaluate(`(${SHOT_PNG})('${key}')`);
  await writeFile(`${OUT}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
}

/**
 * Photo-ID flow: the camera keeps every photo as taken (sharp, without the viewfinder), good
 * wildlife shots earn a shot back, and Identify walks through ecotype → counting → family →
 * roulette → which whale. Screenshots in .shots/idflow-*.png.
 */
export async function idflow(browser, base) {
  const photo = (page, fn) => page.evaluate(`(() => { const s = window.__game.scene.getScene('Photo'); ${fn} })()`);
  const big = { width: 1920, height: 1080 };

  // ---- Classes and ecotype cues across the catalog ----------------------------------------
  let page = await openPage(browser, base, '?scene=Boat');
  await sleep(800);
  const cat = await page.evaluate(`(async () => {
    const W = await import('/src/data/whales.ts');
    const out = { oldMales: [], youngTall: [], tip: { srkw: [], biggs: [] }, calves: 0 };
    for (const sp of ['srkw', 'biggs']) {
      for (const w of W.identifiable(sp)) {
        const age = w.birthYear ? 2026 - w.birthYear : 20;
        const cls = W.whaleClass(w);
        if (w.sex === 'M' && age >= 25 && cls !== 'adultMale') out.oldMales.push(w.id + ' ' + w.features.height.toFixed(2));
        if (cls === 'adultMale' && age < 12) out.youngTall.push(w.id);
        if (cls === 'calf') out.calves++;
        out.tip[sp].push(w.features.roundTip);
      }
    }
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    return { ...out, tip: { srkw: avg(out.tip.srkw), biggs: avg(out.tip.biggs) } };
  })()`);
  check(cat.youngTall.length === 0, `no young whale counts as an adult male (${cat.youngTall.join(', ') || 'none'})`);
  check(cat.oldMales.length === 0, `grown males (25+) have the tall fin (${cat.oldMales.length} don't: ${cat.oldMales.join(', ')})`);
  check(cat.tip.biggs < cat.tip.srkw - 0.2, `Bigg's fin tips are more pointed (avg roundTip ${cat.tip.biggs.toFixed(2)} vs Residents ${cat.tip.srkw.toFixed(2)})`);
  check(cat.calves > 0, `there are calves to count (${cat.calves})`);
  await page.close();

  // ---- The camera: sharp whales, real photos ----------------------------------------------
  page = await openPage(browser, base, '?scene=Photo&whaleId=T65A', big);
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    if ((await photo(page, 'return s.whales[0]?.e ?? 0;')) > 0.9) break;
  }
  const aim = await photo(page, `const w = s.whales[0]; s.viewfinder.setPosition(w.x, w.img.y - w.side.finH * s.px * 0.4); return { D: s.D, scale: w.img.scaleX };`);
  check(aim.D === 2, `whales are painted at screen sharpness on a big screen (D = ${aim.D})`);
  await sleep(50);
  await photo(page, 's.snap();');
  await sleep(300);
  await shot(page, 'idflow-camera');
  const p0 = await photo(page, `const p = s.photos[0]; const t = window.__game.textures.get(p.key); return { key: p.key, n: s.photos.length, whales: p.whales, w: t.width, h: t.height, left: s.shotsLeft };`);
  check(p0.n === 1 && p0.left === 9, `a snap keeps the photo (${p0.n} photos, ${p0.left} shots left of 10)`);
  check(p0.w >= 700, `photos are saved sharp (${p0.w}×${p0.h})`);
  const subj = p0.whales.find((w) => w.id === 'T65A');
  check(!!subj && subj.q > 0.4, `the photo knows T65A is in it (q ${subj?.q?.toFixed(2)})`);
  await saveShot(page, p0.key, 'idflow-photo-0');
  // A well-framed shot of a new kind of wildlife earns the shot back.
  const refund = await photo(page, `s.flyBy('eagle', 'bald eagle'); const c = s.critters[s.critters.length - 1]; c.img.setPosition(600, 150);
    s.viewfinder.setPosition(600, 150); const before = s.shotsLeft; s.snap(); return [before, s.shotsLeft, s.photos.length];`);
  check(refund[1] === refund[0], `a good eagle shot earns the shot back (${refund[0]} → ${refund[1]} left, ${refund[2]} photos)`);
  const again = await photo(page, `const c = s.critters.find((c) => c.kind === 'eagle'); s.viewfinder.setPosition(c.img.x, c.img.y); const before = s.shotsLeft; s.snap(); return [before, s.shotsLeft];`);
  check(again[1] === again[0] - 1, `a second eagle shot doesn't (${again[0]} → ${again[1]})`);
  await page.close();

  await idflowSteps(browser, base);
}

/** Identify, the whole flow from a real roll: ecotype → count → family → roulette → whale. */
export async function idflowSteps(browser, base) {
  const id = (page, fn) => page.evaluate(`(() => { const s = window.__game.scene.getScene('Identify'); ${fn} })()`);
  const photo = (page, fn) => page.evaluate(`(() => { const s = window.__game.scene.getScene('Photo'); ${fn} })()`);
  const score = (page) => page.evaluate(`(async () => (await import('/src/state/GameState.ts')).GameState.score)()`);

  /** A roll of a few photos of the group, then the ID guide. */
  const roll = async (whaleId) => {
    const page = await openPage(browser, base, `?scene=Photo&whaleId=${whaleId}`);
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 60; i++) {
        await sleep(150);
        const up = await photo(page, `return s.whales.findIndex((w) => w.mode !== 'under' && w.e > 0.8);`);
        if (up >= 0) {
          await photo(page, `const w = s.whales[${up}]; s.viewfinder.setPosition(w.x, w.img.y - w.side.finH * s.px * 0.4); s.snap();`);
          break;
        }
      }
      await sleep(400);
    }
    await photo(page, 's.finish();');
    for (let i = 0; i < 30 && !(await page.evaluate(`window.__game.scene.isActive('Identify')`)); i++) await sleep(200);
    await sleep(400);
    return page;
  };

  let page = await roll('T65A');
  let st = await id(page, `const texts = s.children.list.filter((o) => o.type === 'Text').map((o) => o.text).join(' ');
    return { stage: s.stage, photos: s.photos.length, pool: s.pool, leak: s.pool.filter((k) => texts.includes(k)), real: s.photos.every((p) => p.key.startsWith('shot-')) };`);
  check(st.stage === 'ecotype', `Identify opens on the ecotype call (${st.stage})`);
  check(st.photos >= 3 && st.real, `it shows the photos as taken (${st.photos}, real: ${st.real})`);
  check(st.leak.length === 0, `no family names show before the ecotype call (${st.leak.join(', ') || 'none'})`);
  check(st.pool.length >= 6, `families to count against: ${st.pool.length}`);
  await shot(page, 'idflow-ecotype');

  // A wrong call: corrected, no points, and the count goes on with Bigg's families.
  const s0 = await score(page);
  await id(page, `s.answerEcotype('srkw');`);
  await sleep(200);
  st = await id(page, `return { ok: s.ecotypeCorrect, stage: s.stage };`);
  check(st.ok === false && (await score(page)) === s0, `a wrong ecotype call scores nothing (${st.ok})`);
  await shot(page, 'idflow-ecotype-wrong');
  await id(page, `s.countStep();`);
  await sleep(200);

  // Counting: the true make-up keeps the family; overcounting can knock it out.
  st = await id(page, `return { group: s.whale.catalog.group, pool: s.pool };`);
  const roster = await page.evaluate(`(async () => (await import('/src/data/whales.ts')).familyRoster('${st.group}'))()`);
  await id(page, `Object.assign(s.counts, ${JSON.stringify(roster)}); s.countStep();`);
  await sleep(200);
  let fit = await id(page, `return s.fitting();`);
  check(fit.includes(st.group), `the true count keeps the ${st.group} (${fit.length} fit: ${fit.join(', ')})`);
  await shot(page, 'idflow-count');
  await id(page, `s.counts.femJuv = 9; s.countStep();`);
  fit = await id(page, `return s.fitting();`);
  check(!fit.includes(st.group), `overcounting drops it (${fit.length} fit)`);
  await id(page, `Object.assign(s.counts, ${JSON.stringify(roster)}); s.familyStep();`);
  await sleep(200);
  await shot(page, 'idflow-family');

  // A wrong family, then the right one: second-guess points.
  const others = (await id(page, `return s.fitting();`)).filter((k) => k !== st.group);
  await id(page, `s.familyPage('${st.group}');`);
  await sleep(300);
  await shot(page, 'idflow-family-page');
  const s1 = await score(page);
  if (others.length) {
    await id(page, `s.guessFamily('${others[0]}');`);
    await sleep(150);
    await shot(page, 'idflow-family-wrong');
  }
  await id(page, `s.guessFamily('${st.group}');`);
  const s2 = await score(page);
  check(!others.length || s2 - s1 === 40, `right on the second guess: +${s2 - s1}`);

  // The roulette lands on one of the best shots of the family.
  await id(page, `s.roulette();`);
  await sleep(1200);
  await shot(page, 'idflow-roulette');
  for (let i = 0; i < 30 && (await id(page, 'return s.stage;')) !== 'whale'; i++) await sleep(200);
  st = await id(page, `const p = s.pick; const fam = s.whale.catalog.group;
    const ranked = s.photos.map((ph, i) => ({ i, q: Math.max(0, ...ph.whales.filter((w) => w.q > 0.05).map((w) => w.q)) })).sort((a, b) => b.q - a.q).slice(0, 3).map((x) => x.i);
    return { stage: s.stage, idx: p.index, id: p.whale.id, top: ranked, cards: s.whaleCards.map((c) => c.id) };`);
  check(st.stage === 'whale', `the roulette lands (${st.stage}) on photo ${st.idx + 1}, whale ${st.id}`);
  check(st.cards.includes(st.id), `the whale is among the family's cards (${st.cards.length} cards)`);
  await shot(page, 'idflow-whale');
  const card = await id(page, `return s.whaleCards.find((c) => c.id === s.pick.whale.id);`);
  if (card) await page.mouse.click(card.x, card.y);
  await sleep(300);
  check((await id(page, 'return s.stage;')) === 'done', 'picking the right card reveals it');
  await shot(page, 'idflow-done');
  await page.close();

  // Two wrong families: the answer is shown, no family points.
  page = await openPage(browser, base, '?scene=Identify&whaleId=J26&quality=0.8');
  await sleep(500);
  await id(page, `s.answerEcotype('srkw');`);
  const st2 = await id(page, `s.countStep(); s.familyStep(); return { group: s.whale.catalog.group, others: s.fitting().filter((k) => k !== s.whale.catalog.group) };`);
  const a = await score(page);
  await id(page, `s.guessFamily('${st2.others[0]}'); s.guessFamily('${st2.others[1]}');`);
  await sleep(200);
  st = await id(page, `return { tries: s.familyTries, ok: s.familyCorrect };`);
  check(st.tries === 2 && st.ok === false && (await score(page)) === a, `two wrong families: revealed, no points (${st.tries} tries)`);
  await shot(page, 'idflow-family-revealed');
  await page.close();

  // Humpbacks skip straight to the fluke.
  page = await openPage(browser, base, '?scene=Identify&whaleId=BCY0324&quality=0.9&view=fluke');
  for (let i = 0; i < 40 && (await id(page, 'return s?.stage;')) !== 'whale'; i++) await sleep(200);
  st = await id(page, `return { stage: s.stage, cards: s.whaleCards.length };`);
  check(st.stage === 'whale' && st.cards >= 3, `a humpback goes straight to the fluke match (${st.cards} cards)`);
  await shot(page, 'idflow-humpback');
  await page.close();
}

/**
 * Trip report: the trip's best real photos come back as prints, from more than one encounter,
 * with an ID'd whale captioned. Tap one to see it big.
 */
export async function summary(browser, base) {
  const page = await openPage(browser, base, '?scene=Photo&whaleId=J27');
  const scene = (name, fn) => page.evaluate(`(() => { const s = window.__game.scene.getScene('${name}'); ${fn} })()`);
  const gs = (fn) => page.evaluate(`(async () => { const { GameState } = await import('/src/state/GameState.ts'); ${fn} })()`);
  await gs('GameState.reset();');

  // A few good shots of whatever's up.
  const snaps = async (n) => {
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < 60; i++) {
        await sleep(150);
        const up = await scene('Photo', `return s.whales.findIndex((w) => w.mode !== 'under' && w.e > 0.8);`);
        if (up >= 0) {
          await scene('Photo', `const w = s.whales[${up}]; s.viewfinder.setPosition(w.x, w.img.y - w.side.finH * s.px * 0.4); s.snap();`);
          break;
        }
      }
      await sleep(400);
    }
  };
  const toIdentify = async () => {
    await scene('Photo', 's.finish();');
    for (let i = 0; i < 30 && !(await page.evaluate(`window.__game.scene.isActive('Identify')`)); i++) await sleep(200);
    await sleep(400);
  };

  // Encounter 1: J27's family, ID'd right.
  await snaps(4);
  await toIdentify();
  let kept = await gs('return GameState.highlights.length;');
  check(kept >= 1 && kept <= 2, `an encounter keeps its best shot or two (${kept})`);
  await scene('Identify', `s.answerEcotype('srkw'); s.countStep(); s.guessFamily(s.whale.catalog.group); s.roulette();`);
  for (let i = 0; i < 40 && (await scene('Identify', 'return s.stage;')) !== 'whale'; i++) await sleep(150);
  const named = await scene('Identify', `const w = window.__catalog.getWhale(s.pick.whale.id); s.reveal(w, w, s.pick.whale.view); return w.id;`);
  const idCap = await gs(`return GameState.highlights.find((h) => h.caption.includes("ID'd"))?.caption ?? '';`);
  check(idCap.includes(named), `the ID'd photo is captioned with who it is ("${idCap}")`);

  // Encounter 2: a humpback, then a new roll (earlier keepers must survive the cleanup).
  await page.evaluate(`window.__game.scene.getScene('Identify').scene.start('Photo', { whaleId: 'BCY0324' })`);
  await sleep(800);
  await snaps(3);
  await toIdentify();
  const st = await gs(`const tex = window.__game.textures;
    return { n: GameState.highlights.length, alive: GameState.highlights.every((h) => tex.exists(h.key)), rolls: new Set(GameState.highlights.map((h) => h.key.split('-')[1])).size };`);
  check(st.n >= 2 && st.alive, `keepers from both encounters still have their frames (${st.n}, alive: ${st.alive})`);
  check(st.rolls === 2, `the report mixes both encounters (${st.rolls})`);

  await page.evaluate(`window.__game.scene.getScene('Identify').scene.start('Summary')`);
  await sleep(800);
  const prints = await scene('Summary', `return s.children.list.filter((o) => o.type === 'Image' && o.texture.key.startsWith('shot-')).length;`);
  check(prints === st.n, `the trip report shows the prints (${prints})`);
  await shot(page, 'summary');
  // Tap the first print.
  await scene('Summary', `const card = s.children.list.find((o) => o.type === 'Rectangle' && o.input); card.emit('pointerdown');`);
  await sleep(200);
  const big = await scene('Summary', `return s.enlarged.length;`);
  check(big > 0, 'tapping a print enlarges it');
  await shot(page, 'summary-enlarged');
  await page.close();
}

/**
 * How to play: from the title (without starting the trip) and from the in-game pause menu, which
 * stops the trip clock. Esc closes the manual back to the menu; quitting needs a second tap.
 */
export async function help(browser, base) {
  const active = (page) => page.evaluate(`window.__game.scene.getScenes(true).map((s) => s.scene.key)`);
  const key = async (page, k) => { await page.keyboard.press(k); await sleep(250); };
  let page = await openPage(browser, base, '');
  await sleep(1200);
  // Click the title's button like a player would (design box → CSS px).
  const pt = await page.evaluate(`(() => { const t = window.__game.scene.getScene('Title'); const b = t.children.getByName('help-button').getBounds(); const cam = t.cameras.main; const z = cam.zoom * window.__game.scale.zoom;
    return { x: (b.centerX - cam.worldView.x) * z, y: (b.centerY - cam.worldView.y) * z }; })()`);
  await page.mouse.click(pt.x, pt.y);
  await sleep(400);
  let on = await active(page);
  check(on.includes('Help') && !on.includes('Boat'), `the title's button opens the manual without boarding (${on.join(', ')})`);
  const n = await page.evaluate(`window.__game.scene.getScene('Help').pageList.length`);
  for (let i = 0; i < n; i++) {
    await shot(page, `help-${i + 1}`);
    await key(page, 'ArrowRight');
  }
  check((await page.evaluate(`window.__game.scene.getScene('Help').page`)) === n - 1, `arrow keys page through all ${n} pages`);
  const navAt = (i) => page.evaluate(`(() => { const h = window.__game.scene.getScene('Help'); h.show(${i}); return [h.backButton.visible, h.nextButton.visible]; })()`);
  const first = await navAt(0), last = await navAt(n - 1), mid = await navAt(2);
  check(!first[0] && first[1] && last[0] && !last[1] && mid[0] && mid[1], `no Back on the first page, no Next on the last (${JSON.stringify({ first, mid, last })})`);
  await key(page, 'Escape');
  on = await active(page);
  check(on.includes('Title') && !on.includes('Help') && !on.includes('Boat'), `Esc goes back to the title (${on.join(', ')})`);
  await page.close();

  page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const boat = (fn) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${fn} })()`);
  await boat('b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {};');
  await shot(page, 'help-boat-menu-button');
  await key(page, 'p');
  on = await active(page);
  check(on.includes('Menu') && !on.includes('Boat'), `P pauses the trip and opens the menu (${on.join(', ')})`);
  const m0 = await page.evaluate(`(async () => (await import('/src/state/GameState.ts')).GameState.minutes)()`);
  await sleep(2000);
  const m1 = await page.evaluate(`(async () => (await import('/src/state/GameState.ts')).GameState.minutes)()`);
  check(m1 === m0, `the trip clock stops while paused (${m0} → ${m1})`);
  await shot(page, 'help-menu');
  await page.evaluate(`(() => { const m = window.__game.scene.getScene('Menu'); m.scene.launch('Help', { from: 'Menu' }); m.scene.pause(); })()`);
  await sleep(300);
  await shot(page, 'help-from-menu');
  await key(page, 'Escape');
  on = await active(page);
  check(on.includes('Menu') && !on.includes('Help') && !on.includes('Boat'), `Esc closes the manual back to the menu (${on.join(', ')})`);
  await key(page, 'Escape');
  on = await active(page);
  check(on.includes('Boat') && !on.includes('Menu'), `Esc resumes the trip (${on.join(', ')})`);
  await key(page, 'Escape');
  check((await active(page)).includes('Menu'), 'Esc on deck opens the menu too');
  // Quit: the first tap only asks.
  const tapQuit = () => page.evaluate(`(() => { const m = window.__game.scene.getScene('Menu'); const b = m.children.list.find((o) => o.type === 'Container' && o.list[1].text.includes('quit') || o.list?.[1]?.text === 'Quit to title'); b.list[0].emit('pointerdown'); })()`);
  await tapQuit();
  await sleep(200);
  check((await active(page)).includes('Menu'), 'the first tap on Quit asks first');
  await shot(page, 'help-menu-quit');
  await tapQuit();
  await sleep(600);
  on = await active(page);
  check(on.includes('Title') && !on.includes('Boat') && !on.includes('UI'), `the second tap quits to the title (${on.join(', ')})`);
  await page.close();

  // The same on a phone, with real taps: touch wording, the title button, the MENU button.
  const phone = { width: 844, height: 390, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
  page = await openPage(browser, base, '', phone);
  await sleep(1500);
  /** Where a named object (or a button's text) is on the phone's screen, in CSS px. */
  const where = (scene, find) => page.evaluate(`(() => { const s = window.__game.scene.getScene('${scene}'); const o = (${find})(s); const b = o.getBounds(); const cam = s.cameras.main; const z = cam.zoom * window.__game.scale.zoom;
    return { x: (b.centerX - cam.worldView.x) * z, y: (b.centerY - cam.worldView.y) * z }; })()`);
  const button = (label) => `(s) => s.children.list.find((o) => o.type === 'Container' && o.list[1]?.text === '${label}')`;
  const tap = async (p) => { await page.touchscreen.tap(p.x, p.y); await sleep(400); };
  const texts = (scene) => page.evaluate(`window.__game.scene.getScene('${scene}').children.list.flatMap((o) => o.type === 'Text' ? [o.text] : o.type === 'Container' ? o.list.filter((c) => c.type === 'Text').map((c) => c.text) : [])`);

  await tap(await where('Title', `(s) => s.children.getByName('help-button')`));
  on = await active(page);
  check(on.includes('Help') && !on.includes('Boat'), `phone: tapping How to play opens the manual, doesn't board (${on.join(', ')})`);
  let words = (await texts('Help')).join(' | ');
  check(/joystick/.test(words) && /MENU button/.test(words) && !/WASD|Esc|\[/.test(words), `phone: the manual talks about touch controls, not keys`);
  await tap(await where('Help', button('Next ▶')));
  words = (await texts('Help')).join(' | ');
  check(/Tap a blow/.test(words) && (await page.evaluate(`window.__game.scene.getScene('Help').page`)) === 1, 'phone: Next turns the page (and says "tap")');
  await shot(page, 'help-phone');
  await tap(await where('Help', button('Close')));
  on = await active(page);
  check(on.includes('Title') && !on.includes('Help') && !on.includes('Boat'), `phone: Close goes back to the title (${on.join(', ')})`);
  await page.close();

  page = await openPage(browser, base, '?scene=Boat', phone);
  await sleep(1500);
  await page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); b.randomEvent = () => {}; b.maybeStroll = () => {}; b.scheduleRandomEvent = () => {}; })()`);
  const menuBtn = await where('UI', `(s) => s.children.getByName('menu-button')`);
  check((await texts('UI')).includes('MENU'), 'phone: the button under the minimap says MENU');
  await tap(menuBtn);
  on = await active(page);
  check(on.includes('Menu') && !on.includes('Boat'), `phone: tapping MENU pauses the trip (${on.join(', ')})`);
  words = (await texts('Menu')).join(' | ');
  check(words.includes('Resume') && !/Esc|\[/.test(words), `phone: the menu has no key hints (${words})`);
  await shot(page, 'help-phone-menu');
  await tap(await where('Menu', button('How to play')));
  check((await active(page)).includes('Help'), 'phone: How to play opens the manual from the menu');
  await tap(await where('Help', button('Close')));
  await tap(await where('Menu', button('Resume')));
  on = await active(page);
  check(on.includes('Boat') && !on.includes('Menu') && !on.includes('Help'), `phone: Close, then Resume, back to the trip (${on.join(', ')})`);
  await tap(menuBtn);
  await tap(await where('Menu', button('Quit to title')));
  check((await texts('Menu')).includes('Tap again to quit'), 'phone: Quit asks "Tap again to quit"');
  await page.close();
}

/**
 * Music: the soundtrack starts on the first key or tap (not before), keeps scheduling notes,
 * and [N] or the MUSIC toggle (title screen and HUD) turns it off and on without starting the
 * trip. Can't listen in a headless browser; this checks the scheduler and the toggles.
 */
export async function music(browser, base) {
  const page = await openPage(browser, base, '');
  await sleep(1500);
  const dbg = () => page.evaluate(`window.__music.debug()`);
  const toggleText = (scene) => page.evaluate(`window.__game.scene.getScene('${scene}').children.getByName('music-toggle')?.text`);
  let d = await dbg();
  check(!d.started, `no music before the player presses anything (${JSON.stringify(d)})`);
  if (!d.enabled) await page.evaluate(`window.__music.toggle()`); // a previous run left it off

  await page.keyboard.press('Shift');
  await sleep(600);
  d = await dbg();
  check(d.started && d.state === 'running' && d.notesScheduled > 0, `the first key press starts the music (${JSON.stringify(d)})`);
  check(d.song === 'trip', `the title screen plays the game's song (${d.song})`);
  const n0 = d.notesScheduled;
  await sleep(1500);
  d = await dbg();
  check(d.notesScheduled >= n0 + 6, `the song keeps playing (${n0} → ${d.notesScheduled} notes)`);

  await page.keyboard.press('n');
  await sleep(200);
  check(!(await dbg()).enabled && /OFF/.test(await toggleText('Title')), '[N] turns the music off (and the toggle says OFF)');
  await page.keyboard.press('n');
  await sleep(200);
  check((await dbg()).enabled && /ON/.test(await toggleText('Title')), '[N] turns it back on');

  const b = await page.evaluate(`(() => { const r = window.__game.scene.getScene('Title').children.getByName('music-toggle').getBounds(); return { x: r.centerX, y: r.centerY }; })()`);
  await page.mouse.click(b.x, b.y);
  await sleep(400);
  check(!(await dbg()).enabled, 'clicking the title-screen toggle turns the music off');
  check(await page.evaluate(`window.__game.scene.isActive('Title')`), '...without starting the trip');
  await shot(page, 'music-title-off');
  await page.mouse.click(b.x, b.y);
  await sleep(400);
  check((await dbg()).enabled, 'clicking it again turns the music on');

  await page.mouse.click(480, 300);
  await sleep(1500);
  check(await page.evaluate(`window.__game.scene.isActive('Boat')`), 'a click elsewhere still boards the boat');
  await sleep(500);
  check((await dbg()).sfxLog.includes('yay'), 'the trip starts with the guests\' "yaaay"');
  await sleep(2500);
  await page.keyboard.press('m');
  await sleep(200);
  const chartDbg = await dbg();
  check(chartDbg.paused && chartDbg.sfxLog.at(-1) === 'page' && chartDbg.song === 'trip', `opening the chart: a short pause and a chime, same song (${JSON.stringify({ paused: chartDbg.paused, last: chartDbg.sfxLog.at(-1), song: chartDbg.song })})`);
  await sleep(800);
  check(!(await dbg()).paused, '...then the song carries on');
  await page.keyboard.press('Escape');
  await sleep(200);
  check((await dbg()).sfxLog.at(-1) === 'pageBack', 'closing it: a chime going back');
  await sleep(800);
  check(/SOUND ON/.test((await toggleText('UI')) ?? ''), 'the HUD has a SOUND toggle');
  await shot(page, 'music-hud');

  // Sound effects: points, sass stars and the camera shutter each make a sound.
  const fx = async (js) => {
    const before = (await dbg()).sfxPlayed;
    await page.evaluate(js);
    await sleep(300);
    return (await dbg()).sfxPlayed - before;
  };
  check((await fx(`window.__state.score += 1`)) === 1, 'points going up play a coin blip');
  check((await fx(`window.__state.score += 300`)) === 1, 'a big score plays the power-up');
  check((await fx(`window.__state.score += 1; window.__state.stars += 1`)) === 1, 'a sass star plays one sparkle (not a coin too)');
  check((await fx(`window.__game.scene.getScene('Boat').spawnPuke()`)) === 0, 'guests make no sounds: puking is silent');
  check((await fx(`(() => { const b = window.__game.scene.getScene('Boat'); b.guestAsks(); const g = b.guests.find((o) => o.question); if (g) b.answerGuest(g); })()`)) === 0, '...and so is a guest asking a question');
  for (let i = 0; i < 4 && (await page.evaluate(`window.__game.scene.getScene('UI').busy`)); i++) { await page.keyboard.press('e'); await sleep(600); } // answer it
  // Mopping: a mess right under Sam, hold E.
  await page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); b.messes.forEach((m) => b.cleanMess(m)); b.spawnPuke(b.sam.x, b.sam.y); })()`);
  await sleep(200);
  const mopBefore = (await dbg()).sfxPlayed;
  await page.keyboard.down('e'); await sleep(700); await page.keyboard.up('e');
  const mop = await dbg();
  check(mop.sfxLog.includes('mop') && mop.sfxPlayed - mopBefore >= 3, `holding E to mop makes swishing sounds (${mop.sfxPlayed - mopBefore}: ${mop.sfxLog.slice(-4).join(', ')})`);
  check((await fx(`window.__game.scene.getScene('Boat').splashAt(100, 100)`)) === 0, 'whale splashes on the boat map are silent (only photo mode splashes)');

  // The mini-games get their own song, and handing an item over has its own sound (no coin on top).
  const boat = (js) => page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); ${js} })()`);
  await boat(`b.startMiniGame('blankets');`);
  await sleep(300);
  check((await dbg()).song === 'minigame', 'a mini-game switches to the mini-game song');
  await page.evaluate(`(() => { const b = window.__game.scene.getScene('Boat'); const g = b.guests.find((o) => o.wants); b.miniGame.carrying = 1; b.miniGame.carried.push(b.add.image(0, 0, 'puke')); b.giveItem(g); })()`);
  await sleep(300);
  const last = (await dbg()).sfxLog.slice(-2);
  check(last.at(-1) === 'give' || (last.includes('give') && !last.includes('coin')), `handing a blanket over plays its own sound, not a coin too (${last.join(', ')})`);
  await boat(`b.endMiniGame();`);
  await sleep(300);
  const ended = await dbg();
  check(ended.paused && ended.sfxLog.at(-1) === 'uhoh', `a poor mini-game ends with the music paused and an "uh-oh" (${ended.paused}, ${ended.sfxLog.slice(-2).join(', ')})`);
  await sleep(2200);
  check((await dbg()).song === 'trip' && !(await dbg()).paused, 'then the trip song comes back');

  // Sugar rush: a zip when it starts, quick footsteps while Sam runs.
  for (let i = 0; i < 4 && (await page.evaluate(`window.__game.scene.getScene('UI').busy`)); i++) { await page.keyboard.press('e'); await sleep(600); } // close the mini-game's report
  await boat(`b.sugarUntil = b.time.now + 3000;`);
  const patBefore = (await dbg()).sfxPlayed;
  await page.keyboard.down('ArrowLeft'); await sleep(600); await page.keyboard.up('ArrowLeft');
  const pat = await dbg();
  check(pat.sfxLog.filter((n) => n === 'patter').length >= 4, `on a sugar rush, Sam's running makes quick footsteps (${pat.sfxPlayed - patBefore}: ${pat.sfxLog.slice(-5).join(', ')})`);
  await sleep(2700);
  check((await dbg()).sfxLog.includes('rushEnd'), 'a slide-down sound when the sugar rush wears off');

  // Spotting whales through the binoculars: only the crowd's "yaaay" (no power-up for the +50, no dialog blip).
  const spotBefore = (await dbg()).sfxPlayed;
  await boat(`b.whalesOut = { species: 'srkw', expiresAt: window.__state.minutes + 5 }; b.spotted(100, 10);`);
  await sleep(500);
  const spotDbg = await dbg();
  const spot = spotDbg.sfxLog.slice(-(spotDbg.sfxPlayed - spotBefore) || 10);
  check(spot.at(-1) === 'yay' && !spot.includes('powerup') && !spot.includes('blip'), `spotting whales plays just the "yaaay" (${spot.join(', ')})`);
  await page.close();

  // In photo mode, a breaching whale makes a water splash when it crashes back in.
  const photo = await openPage(browser, base, '?scene=Photo&whaleId=T137A');
  await photo.bringToFront(); // sound pauses in background tabs
  await sleep(800);
  await photo.keyboard.press('x'); // (a modifier key alone doesn't count as a user gesture)
  await sleep(300);
  await photo.evaluate(`(() => { const s = window.__game.scene.getScene('Photo'); s.whales.forEach((w) => { w.mode = 'under'; }); s.surface(s.whales[0], 'breach'); })()`);
  await sleep(4000);
  const pl = await photo.evaluate(`window.__music.debug()`);
  check(pl.sfxLog.includes("splash"), `a breach in photo mode splashes (${JSON.stringify(pl)})`);
  await photo.close();

  // The trip report: a beat of quiet and a verdict, then the chill song.
  for (const good of [true, false]) {
    const rep = await openPage(browser, base, '?scene=Boat');
    await rep.bringToFront();
    await sleep(1000);
    await rep.keyboard.press('x');
    await sleep(300);
    await rep.evaluate(`(() => {
      const st = window.__state;
      st.passengerHappiness = ${good ? 80 : 30};
      st.photos = ${good} ? [{ whale: { id: 'J27' }, quality: 0.8, identifiedAs: 'J27', correct: true }] : [];
      const g = window.__game;
      g.scene.stop('UI'); g.scene.getScene('Boat').scene.start('Summary');
    })()`);
    await sleep(500);
    const r = await rep.evaluate(`window.__music.debug()`);
    check(r.paused && r.sfxLog.at(-1) === (good ? 'yay' : 'uhoh') && !r.sfxLog.includes('horn') && r.song === 'trip',
      `trip report, ${good ? 'a good trip' : 'a poor trip'}: music pauses for "${good ? 'yaaay' : 'uh-oh'}" (${JSON.stringify({ paused: r.paused, last: r.sfxLog.slice(-2), song: r.song })})`);
    await rep.close();
  }
}
