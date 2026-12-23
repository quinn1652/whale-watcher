// Visual + behavioral verification in headless Chrome.
//
//   npm run verify                 # all checks
//   npm run verify -- closeups     # just one (names: see CHECKS below)
//   npm run verify -- --url http://localhost:5173   # use an already-running dev server
//
// Starts its own Vite dev server unless --url is given. Screenshots land in .shots/ (gitignored).
// Exits 1 if any check fails or the page throws.

import { createServer } from 'vite';
import { ROOT, OUT, failures, launch } from './lib.mjs';
import * as checks from './checks.mjs';

const CHECKS = {
  playthrough: checks.playthrough,
  closeups: checks.closeups,
  collisions: checks.collisions,
  stutter: checks.stutter,
  viewfinder: checks.viewfinder,
  map: checks.map,
  dialog: checks.dialog,
  catalog: checks.catalog,
  photo: checks.photo,
  guests: checks.guests,
  identify: checks.identify,
  idmarks: checks.idmarks,
  fincards: checks.fincards,
  questions: checks.questions,
  minigames: checks.minigames,
  sightings: checks.sightings,
  newtrip: checks.newtrip,
  music: checks.music,
  startup: checks.startup,
  touch: checks.touch,
  mobile: checks.mobile,
  gift: checks.gift,
  characters: checks.characters,
  colin: checks.colin,
  idflow: checks.idflow,
  summary: checks.summary,
  help: checks.help,
};

const args = process.argv.slice(2);
// --gpu: use the real GPU instead of software rendering (for frame-timing checks like startup).
const gpuIdx = args.indexOf('--gpu');
const gpu = gpuIdx >= 0 && !!args.splice(gpuIdx, 1);
const urlIdx = args.indexOf('--url');
let base = urlIdx >= 0 ? args.splice(urlIdx, 2)[1] : undefined;
const unknown = args.filter((a) => !(a in CHECKS));
if (unknown.length) {
  console.error(`Unknown check(s): ${unknown.join(', ')}. Available: ${Object.keys(CHECKS).join(', ')}`);
  process.exit(2);
}
const selected = args.length ? args : Object.keys(CHECKS);

let server;
if (!base) {
  // Port 8080 (the configured dev port) is often taken on this machine; let Vite pick a free one.
  server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5191, strictPort: false } });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}

const browser = await launch({ gpu });
try {
  for (const name of selected) {
    console.log(`▶ ${name}`);
    await CHECKS[name](browser, base);
  }
} finally {
  await browser.close();
  await server?.close();
}

console.log(`\nScreenshots: ${OUT}`);
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log('All checks passed.');
