// Build src/data/coastline.json from OpenStreetMap (© OpenStreetMap contributors, ODbL).
//
//   npm run map:data
//
// Downloads the natural=coastline ways around the San Juan Islands from the Overpass API,
// stitches them into land polygons clipped to MAP_BOUNDS, simplifies them, and also grabs
// island / town names (for labels) and the marina position. The output is committed, so the
// game never talks to OSM at runtime. Re-run only if you change the bounds or want fresher data.
//
// OSM convention: coastline ways run with LAND ON THE LEFT. Clipped open coastlines are
// closed by walking the map border counter-clockwise, which keeps land on the left too.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'src/data/coastline.json');
const CACHE = path.join(ROOT, 'scripts/map/.cache/overpass.json'); // gitignored; delete it (or pass --fresh) to re-download

/** Map area: Anacortes → San Juan Islands → Haro Strait → Smith Island. */
const BOUNDS = { latMin: 48.25, latMax: 48.8, lonMin: -123.35, lonMax: -122.5 };
const PAD = 0.05; // fetch a bit beyond the bounds so every coastline crossing the edge is complete there
const SIMPLIFY_KM = 0.025; // Douglas-Peucker tolerance (25 m) — well under one map pixel
const MIN_AREA_KM2 = 0.0015; // drop rocks smaller than ~40×40 m
const OVERPASS = process.env.OVERPASS_URL ?? 'https://lz4.overpass-api.de/api/interpreter';

const KM_LAT = 111.32;
const KM_LON = 111.32 * Math.cos((((BOUNDS.latMin + BOUNDS.latMax) / 2) * Math.PI) / 180);
const W = (BOUNDS.lonMax - BOUNDS.lonMin) * KM_LON;
const H = (BOUNDS.latMax - BOUNDS.latMin) * KM_LAT;
const toKm = (lat, lon) => ({ x: (lon - BOUNDS.lonMin) * KM_LON, y: (lat - BOUNDS.latMin) * KM_LAT });
const toLL = (p) => [+(BOUNDS.lonMin + p.x / KM_LON).toFixed(5), +(BOUNDS.latMin + p.y / KM_LAT).toFixed(5)];

// ---------------------------------------------------------------------------
// 1. Download
// ---------------------------------------------------------------------------
const bb = (b, pad = 0) => `${b.latMin - pad},${b.lonMin - pad},${b.latMax + pad},${b.lonMax + pad}`;
const query = `
[out:json][timeout:180];
way["natural"="coastline"](${bb(BOUNDS, PAD)});
out geom;
nwr["place"~"^(island|islet)$"]["name"](${bb(BOUNDS)});
out center tags;
node["place"~"^(city|town|village)$"]["name"](${bb(BOUNDS)});
out tags;
nwr["leisure"="marina"]["name"~"Cap Sante",i](48.48,-122.65,48.55,-122.55);
out center tags;
`;

/** Try each Overpass server with exponential backoff (the public servers are often busy). */
async function overpass(q) {
  const servers = [OVERPASS, 'https://overpass-api.de/api/interpreter'];
  let wait = 5000;
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = servers[attempt % servers.length];
    console.log(`Querying ${new URL(url).host}…`);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'whale-watcher-map-builder/1.0' },
        body: 'data=' + encodeURIComponent(q),
      });
      const text = await res.text();
      if (res.ok) {
        try {
          const json = JSON.parse(text);
          if (json.remark) console.log(`  remark: ${json.remark}`);
          if (!json.remark?.includes('error')) return json;
        } catch {
          console.log(`  not JSON: ${text.replace(/\s+/g, ' ').slice(0, 200)}`);
        }
      } else {
        console.log(`  ${res.status} ${text.split('\n').find((l) => l.trim()) ?? ''}`);
      }
    } catch (e) {
      console.log(`  ${e.message}`);
    }
    console.log(`  retrying in ${wait / 1000}s`);
    await new Promise((r) => setTimeout(r, wait));
    wait *= 2;
  }
  throw new Error('All Overpass servers failed');
}
let raw;
if (!process.argv.includes('--fresh')) raw = await readFile(CACHE, 'utf8').then(JSON.parse).catch(() => null);
if (raw?.query !== query) {
  raw = { query, ...(await overpass(query)) };
  await mkdir(path.dirname(CACHE), { recursive: true });
  await writeFile(CACHE, JSON.stringify(raw));
} else console.log('Using cached Overpass response (pass --fresh to re-download)');
const { elements } = raw;
// islands drawn as closed coastline ways come back twice: with geometry (coastline) and with a center (label)
const coast = elements.filter((e) => e.type === 'way' && e.tags?.natural === 'coastline' && e.geometry);
console.log(`  ${coast.length} coastline ways, ${elements.length - coast.length} other features`);

// ---------------------------------------------------------------------------
// 2. Stitch ways into chains by shared end points
// ---------------------------------------------------------------------------
// (`out geom` has no node ids, so match ways by their end coordinates.)
const key = (g) => `${g.lat},${g.lon}`;
for (const w of coast) w.nodes = w.geometry.map(key);
const byFirst = new Map(), byLast = new Map();
for (const w of coast) { byFirst.set(w.nodes[0], w); byLast.set(w.nodes.at(-1), w); }
const used = new Set();
const chains = [];
for (const start of coast) {
  if (used.has(start)) continue;
  used.add(start);
  let nodes = [...start.nodes], geom = [...start.geometry];
  for (let w; (w = byFirst.get(nodes.at(-1))) && !used.has(w); ) {
    used.add(w); nodes.push(...w.nodes.slice(1)); geom.push(...w.geometry.slice(1));
  }
  for (let w; (w = byLast.get(nodes[0])) && !used.has(w); ) {
    used.add(w); nodes = [...w.nodes.slice(0, -1), ...nodes]; geom = [...w.geometry.slice(0, -1), ...geom];
  }
  chains.push({ closed: nodes[0] === nodes.at(-1), pts: geom.map((g) => toKm(g.lat, g.lon)) });
}
console.log(`  ${chains.length} chains (${chains.filter((c) => c.closed).length} closed)`);

// ---------------------------------------------------------------------------
// 3. Clip to the map rectangle
// ---------------------------------------------------------------------------
const inside = (p) => p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H;

/** Liang–Barsky: parametric [t0, t1] of segment a→b inside the rect, or null. */
function clipSeg(a, b) {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x], [dx, W - a.x], [-dy, a.y], [dy, H - a.y]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [t0, t1];
}
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Position along the border, counter-clockwise from the bottom-left corner. */
function borderT(p) {
  const e = 1e-7;
  if (Math.abs(p.y) < e) return p.x;
  if (Math.abs(p.x - W) < e) return W + p.y;
  if (Math.abs(p.y - H) < e) return W + H + (W - p.x);
  return 2 * W + H + (H - p.y);
}
const PERIM = 2 * (W + H);
const CORNERS = [{ t: W, p: { x: W, y: 0 } }, { t: W + H, p: { x: W, y: H } }, { t: 2 * W + H, p: { x: 0, y: H } }, { t: PERIM, p: { x: 0, y: 0 } }];

const rings = [];
const pieces = [];
for (const c of chains) {
  let pts = c.pts;
  if (c.closed && pts.every(inside)) { rings.push(pts.slice(0, -1)); continue; }
  if (c.closed) {
    // rotate so the ring starts outside — then every inside stretch has a clean entry and exit
    const k = pts.findIndex((p) => !inside(p));
    if (k < 0) continue;
    pts = [...pts.slice(k, -1), ...pts.slice(0, k + 1)];
  }
  let cur = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const c2 = clipSeg(a, b);
    if (!c2) continue;
    const [t0, t1] = c2;
    if (!cur) {
      if (t0 === 0 && inside(a) && i > 0) continue; // shouldn't happen
      cur = { pts: [lerp(a, b, t0)], entered: t0 > 0 || !inside(a) };
    }
    cur.pts.push(lerp(a, b, t1));
    if (t1 < 1) { pieces.push(cur); cur = null; }
  }
  if (cur) console.warn('  ! coastline ends inside the map (data gap) — dropping a piece of', cur.pts.length, 'points');
}
for (const p of pieces) { p.tIn = borderT(p.pts[0]); p.tOut = borderT(p.pts.at(-1)); }

// Close clipped pieces by walking the border counter-clockwise to the next entry.
const open = new Set(pieces);
for (const first of pieces) {
  if (!open.has(first)) continue;
  open.delete(first);
  const ring = [...first.pts];
  let cur = first;
  for (let guard = 0; guard < 10000; guard++) {
    let best = null, bestD = Infinity;
    for (const q of [...open, first]) {
      const d = (q.tIn - cur.tOut + PERIM) % PERIM;
      if (d < bestD) { bestD = d; best = q; }
    }
    for (const c of CORNERS) {
      for (const ct of [c.t, c.t - PERIM, c.t + PERIM]) {
        const d = ct - cur.tOut;
        if (d > 0 && d < bestD) ring.push(c.p);
      }
    }
    if (best === first) break;
    open.delete(best);
    ring.push(...best.pts);
    cur = best;
  }
  rings.push(ring);
}

// ---------------------------------------------------------------------------
// 4. Simplify + drop tiny rocks
// ---------------------------------------------------------------------------
const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts.at(-1);
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1e-9;
  let idx = 0, max = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((b.x - a.x) * (a.y - pts[i].y) - (a.x - pts[i].x) * (b.y - a.y)) / len;
    if (d > max) { max = d; idx = i; }
  }
  if (max <= tol) return [a, b];
  return [...dp(pts.slice(0, idx + 1), tol).slice(0, -1), ...dp(pts.slice(idx), tol)];
}
function simplifyRing(r) {
  // split at the vertex farthest from r[0] so DP works on two open halves
  let far = 0, fd = 0;
  r.forEach((p, i) => { const d = Math.hypot(p.x - r[0].x, p.y - r[0].y); if (d > fd) { fd = d; far = i; } });
  const a = dp([...r.slice(0, far + 1)], SIMPLIFY_KM), b = dp([...r.slice(far), r[0]], SIMPLIFY_KM);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}
const land = rings
  .filter((r) => Math.abs(area(r)) >= MIN_AREA_KM2)
  .map(simplifyRing)
  .filter((r) => r.length >= 3)
  .sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));

// ---------------------------------------------------------------------------
// 5. Labels + marina
// ---------------------------------------------------------------------------
const pos = (e) => e.center ?? { lat: e.lat, lon: e.lon };
const inBounds = ({ lat, lon }) => lat >= BOUNDS.latMin && lat <= BOUNDS.latMax && lon >= BOUNDS.lonMin && lon <= BOUNDS.lonMax;
const seen = new Set();
const labels = elements
  .filter((e) => e.tags?.place && e.tags?.name && !e.geometry)
  .map((e) => ({ name: e.tags.name, kind: e.tags.place, ...pos(e) }))
  .filter((l) => l.lat && inBounds(l) && !seen.has(l.name) && seen.add(l.name))
  .map((l) => ({ name: l.name, kind: l.kind, lat: +l.lat.toFixed(5), lon: +l.lon.toFixed(5) }));
const marinaEl = elements.find((e) => e.tags?.leisure === 'marina');
const marina = marinaEl ? { name: marinaEl.tags.name, lat: +pos(marinaEl).lat.toFixed(5), lon: +pos(marinaEl).lon.toFixed(5) } : null;

const out = {
  source: 'OpenStreetMap (natural=coastline, place=*, leisure=marina) via Overpass API',
  attribution: '© OpenStreetMap contributors',
  license: 'ODbL 1.0 — https://opendatacommons.org/licenses/odbl/',
  generated: new Date().toISOString().slice(0, 10),
  bounds: BOUNDS,
  marina,
  labels,
  /** Land polygons as flat [lon, lat, lon, lat, …] rings. Outer land rings are CCW; fill with even-odd. */
  land: land.map((r) => r.flatMap(toLL)),
};
await writeFile(OUT, JSON.stringify(out) + '\n');
const nPts = land.reduce((s, r) => s + r.length, 0);
console.log(`Wrote ${path.relative(ROOT, OUT)}: ${land.length} land polygons, ${nPts} points, ${labels.length} labels, marina: ${marina?.name ?? 'NOT FOUND'}`);
