// Individual checks. Each takes (browser, baseUrl), saves screenshots to .shots/,
// and records failures via check(). Add new checks here and register them in run.mjs.

import { check, openPage, shot, sleep } from './lib.mjs';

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

  await boat(`b.spawnPuke(); b.guestAsks(); b.dirtyHead();`);
  await sleep(800);
  await shot(page, 'boat-events');

  await boat(`b.sam.setPosition(36*${TILE}+16, 6*${TILE}+28); b.whalesOut = { species: 'srkw', expiresAt: 999 };`);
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

  for (const [id, q] of [['J26', 0.9], ['T65A', 0.3], ['BCY0324', 0.95]]) {
    page = await openPage(browser, base, `?scene=Identify&whaleId=${id}&quality=${q}`);
    await sleep(1200);
    await shot(page, `id-${id}-${q}`);
    await page.close();
  }
}

/** Sam must stop exactly at walls (physics bodies line up with tiles). */
export async function collisions(browser, base) {
  const page = await openPage(browser, base, '?scene=Boat');
  await sleep(1500);
  const pos = () => page.evaluate(`(() => { const s = window.__game.scene.getScene('Boat').sam; return [Math.round(s.body.left), Math.round(s.body.top)]; })()`); // physics body edges
  await page.keyboard.down('ArrowLeft'); await sleep(2500); await page.keyboard.up('ArrowLeft');
  const [x] = await pos();
  check(Math.abs(x - 29 * TILE) <= 2, `walking left stops at the cabin wall (body left=${x}, expected ≈${29 * TILE})`);
  await page.keyboard.down('ArrowUp'); await sleep(1500); await page.keyboard.up('ArrowUp');
  const [, y] = await pos();
  check(Math.abs(y - 7 * TILE) <= 2, `walking up stops at the wheelhouse wall (body top=${y}, expected ≈${7 * TILE})`);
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
  await sleep(1200);
  // Pick the card that is Jack and check the reveal mentions his mother.
  const ok = await page.evaluate(() => {
    const s = window.__game.scene.getScene('Identify');
    s.reveal(window.__catalog.getWhale('T137A'), window.__catalog.getWhale('T137A'), 0.9);
    return s.children.list.some((o) => o.type === 'Text' && /Mom: T137 "Loon"/.test(o.text) && /Jack/.test(o.text));
  });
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
  await shot(page, 'photo-breach');
  await page.evaluate(scene(`const w = s.whales.filter((w) => w.mode === 'under').sort((a, b) => b.c - a.c)[0] ?? s.whales[0]; w.mode = 'under'; s.surface(w, 'spyhop');`));
  await sleep(1600);
  await shot(page, 'photo-spyhop');
  await page.close();

  // Bigg's hunt (seal) at a spot with seals and eagles.
  page = await openPage(browser, base, '?scene=Photo&whaleId=T65A');
  await sleep(500);
  await page.evaluate(scene(`s.whales.forEach((w) => { w.mode = 'under'; w.img.setVisible(false); }); s.hunt();`));
  await sleep(1800);
  const h = await page.evaluate(scene(`return { seal: s.critters.some((c) => c.kind === 'seal'), quick: s.whales.filter((w) => w.mode === 'quick').length };`));
  check(h.seal && h.quick >= 1, `Bigg's hunt: a seal flees and the family makes quick surfacings (${JSON.stringify(h)})`);
  await shot(page, 'photo-hunt');
  await page.close();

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
}
