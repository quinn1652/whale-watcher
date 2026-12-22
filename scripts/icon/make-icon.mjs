// Draws the Home Screen / app icon: an orca's tall dorsal fin surfacing in the Salish Sea, with a
// blow and a far-off island. Pixel art on a 36×36 grid, scaled up by whole pixels (edges padded
// with their own colors for sizes that don't divide evenly).
// Writes public/apple-touch-icon.png (180), public/icon-192.png and public/icon-512.png.
// Run: npm run icon
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const N = 36;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = {
  sky: ['#5aa9d1', '#72bbdf', '#90cde9', '#b3def0'],
  island: '#3d6a6e', islandTop: '#4f7f7f',
  sea: ['#2f84ad', '#276f97', '#1f5c80', '#174a69', '#113b55'],
  body: '#1b1f27', bodyLit: '#3a4250', saddle: '#c3ccd2', saddleDark: '#98a4ac',
  outline: '#0a1720', foam: '#e8f7fc', foamDim: '#a6d8ea', blow: '#f4fbfe', blowShade: '#c9e6f2',
};
const HORIZON = 14, WATER = 27;
const img = Array.from({ length: N }, () => Array(N).fill(null));
const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) img[y][x] = c; };

// Sky and sea in clean bands.
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  set(x, y, y < HORIZON ? C.sky[Math.min(3, Math.floor(y / 3.6))] : C.sea[Math.min(4, Math.floor((y - HORIZON) / 4.4))]);
}
// A distant island on the horizon.
for (let x = 20; x < N; x++) {
  const top = Math.round(HORIZON - 3 * Math.sin(Math.PI * (x - 20) / 22) - (x > 27 ? 1 : 0));
  for (let y = top; y < HORIZON; y++) set(x, y, y === top ? C.islandTop : C.island);
}

// The orca: fin + back above the water line, facing left.
const mask = Array.from({ length: N }, () => Array(N).fill(false));
// A long rounded back, the head (left) blunter than the tail end.
const backTop = (x) => (x < 15 ? 19 + ((x - 15) / 13) ** 2 * 8 : 19 + ((x - 15) / 19) ** 2 * 8);
for (let x = 0; x < N; x++) for (let y = Math.ceil(backTop(x)); y < WATER; y++) mask[y][x] = true;
const TIP = 3, BASE = 20;
for (let y = TIP; y <= BASE; y++) {
  const t = (y - TIP) / (BASE - TIP);
  const lead = 22 - 8 * t ** 0.65;                         // convex leading edge
  const trail = 22 + 0.5 * t - 2 * Math.sin(Math.PI * t); // concave trailing edge, swept back
  for (let x = Math.round(lead); x <= Math.round(trail); x++) mask[y][x] = true;
}
const inMask = (x, y) => x >= 0 && y >= 0 && x < N && y < N && mask[y][x];
for (let y = 0; y < WATER; y++) for (let x = 0; x < N; x++) {
  if (!mask[y][x]) continue;
  const lit = !inMask(x, y - 1) || !inMask(x - 1, y); // a lit rim along the top and front
  set(x, y, lit ? C.bodyLit : C.body);
}
// Gray saddle patch behind the fin.
for (let x = 23; x <= 29; x++) {
  const top = Math.ceil(backTop(x));
  const rows = x === 23 || x === 29 ? 2 : 3;
  for (let y = top + 1; y <= top + rows && y < WATER; y++) set(x, y, y === top + rows ? C.saddleDark : C.saddle);
}
// Outline.
for (let y = 0; y < WATER; y++) for (let x = 0; x < N; x++) {
  if (mask[y][x]) continue;
  if (inMask(x + 1, y) || inMask(x - 1, y) || inMask(x, y + 1) || inMask(x, y - 1)) set(x, y, C.outline);
}
// Foam where the back breaks the surface, and a ripple below.
let x0 = N, x1 = 0;
for (let x = 0; x < N; x++) if (mask[WATER - 1][x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
for (let x = x0 - 3; x <= x1 + 3; x++) set(x, WATER, x < x0 || x > x1 ? C.foamDim : C.foam);
for (let x = x0 + 2; x <= x1 - 2; x++) set(x, WATER + 1, C.foamDim);
for (let x = x0 + 6; x <= x1 - 8; x++) set(x, WATER + 3, C.sea[2]);
// The blow above the blowhole: a bushy column that widens and drifts as it rises.
for (let y = 4; y <= 19; y++) {
  const up = (19 - y) / 15;
  const cx = 6 + up * 1.5, half = 0.4 + up ** 1.4 * 3.6 - (y < 8 ? ((8 - y) / 3.6) ** 2 * 3.6 : 0);
  for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) set(x, y, x >= Math.round(cx + half) - (up > 0.4 ? 1 : 0) && half > 1 ? C.blowShade : C.blow);
}

function png(size) {
  const scale = Math.floor(size / N), pad = Math.floor((size - N * scale) / 2);
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 3);
    const y = Math.min(N - 1, Math.max(0, Math.floor((py - pad) / scale)));
    for (let px = 0; px < size; px++) {
      const x = Math.min(N - 1, Math.max(0, Math.floor((px - pad) / scale)));
      hex(img[y][x]).forEach((v, i) => (row[1 + px * 3 + i] = v));
    }
    rows.push(row);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0)),
  ]);
}
for (const [name, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
  writeFileSync(new URL(`../../public/${name}.png`, import.meta.url), png(size));
  console.log(`public/${name}.png (${size}×${size})`);
}
