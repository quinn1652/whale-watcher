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

  await boat(`b.startEncounter('srkw', 'port'); b.sam.setPosition(20*${TILE}+16, 1*${TILE}+28);`);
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
