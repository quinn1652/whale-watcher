// Photo-ID: what every identifiable whale looks like, and who turns up on a trip.
//
// Every living orca and humpback in the catalog (src/data/catalog/) can be photographed and
// identified. Each gets ID marks (`FinFeatures`): the dorsal fin, the saddle patch on its
// LEFT side (the side researchers catalog, and the side the game shows), the eye patch,
// scars, and for humpbacks the pattern under the tail fluke.
//
// Where do the marks come from?
//  1. ROSTER below: hand-tuned fins for famous whales (Jack, Chainsaw, Notch...).
//  2. The catalog's ID traits, when the guide describes a mark ("left saddle: finger",
//     "notch in the middle of his fin", "cookie-cutter shark bite scars").
//  3. Everything else is generated from the whale's ID (seeded, so it's the same every
//     time) and kept visibly different from its own family members, since telling
//     relatives apart is the whole game.
//
// ⚠️ ACCURACY: generated marks are invented, and the hand-tuned fins have not been compared
// to photos yet. Every whale stays `verified: false` until someone checks it against a
// current ID guide. Never copy guide photos; draw from these numbers (see
// docs/DEVELOPMENT_PLAN.md, "Art & photo rights").

import { EYE_PATCHES } from './eyePatches';
import { FIN_CARDS, SADDLE_STEP, SADDLE_X0 } from './finCards';
import { CATALOG, GAME_YEAR, findWhale, getGroup, groupMembers, isAlive, spokenId, type CatalogWhale } from './catalog';

export { GAME_YEAR };

export type Species = 'srkw' | 'biggs' | 'humpback' | 'gray' | 'minke';

export const SPECIES_LABEL: Record<Species, string> = {
  srkw: 'Southern Resident killer whale',
  biggs: "Bigg's (transient) killer whale",
  humpback: 'Humpback whale',
  gray: 'Gray whale',
  minke: 'Minke whale',
};

/**
 * Which part of the whale a photo shows: the dorsal fin + saddle patch (a normal surfacing),
 * the eye patch (a spy-hop), or the underside of a humpback's tail (a fluke-up dive).
 */
export type IdView = 'side' | 'eye' | 'fluke';

export const VIEW_LABEL: Record<IdView, string> = {
  side: 'dorsal fin + saddle patch',
  eye: 'eye patch',
  fluke: 'fluke underside',
};

/**
 * Saddle patch shapes, in the ID guides' words: closed (solid gray), open (a big black
 * intrusion), finger (a thin black finger reaching down), hook / checkmark, and a vertical notch.
 */
export type SaddleKind = 'closed' | 'open' | 'finger' | 'hook' | 'notch' | 'none';

/** Orca eye patch, left side. All 0..1; see eyePatches.ts for real ones. */
export interface EyePatch {
  /** Overall size. */
  size: number;
  /** Long and slim (1) vs short and tall (0). */
  len: number;
  /** 0.5 = level; higher = back end raised (real patches stay within about ±10°). */
  tilt: number;
  /** How pointed the back end is. */
  taper: number;
  /** Domed top over a flatter bottom ("loaf" shape). */
  dome: number;
  /** How pointed the front end is. */
  front: number;
  /** 0 = none, else where a dip cuts into the top edge (0.1 front .. 0.9 back). */
  notch: number;
  /** A step cut out of the lower front end. */
  frontNotch: boolean;
  /** Dark spots inside the patch (0..3). */
  spots: number;
}

export interface FlukePattern {
  /** 0..1, how much of the underside is white (0 = all black, 1 = almost all white). */
  white: number;
  /** Seeds the blotches, spots and serrations. */
  seed: number;
  /** 0..1, how ragged the trailing edge is. */
  edge: number;
  /** Rake-mark scars (0..3 groups of lines). */
  scars: number;
  /** A bite missing from the trailing edge: -1 left lobe, 1 right lobe, 0 none. */
  chunk: -1 | 0 | 1;
}

/**
 * A real saddle patch outline (from fin-card measurements): columns every `step` fin-base
 * widths from `x0` relative to the fin's trailing base, each a list of [top, bottom] depth
 * ranges below the top of the back (also in base widths). `edge` = how far back it was seen.
 */
export interface SaddleShape {
  x0: number;
  step: number;
  cols: [number, number][][];
  edge: number;
}

export interface FinFeatures {
  /** 0..1, tall adult-male fins ~0.9+, females/juveniles ~0.4-0.6 */
  height: number;
  /** -1..1, how much the tip hooks back (positive = more falcate/curved) */
  hook: number;
  /** 0..1, 0 = pointy tip (typical Bigg's), 1 = rounded tip (more typical of Residents) */
  roundTip: number;
  /** Nicks along the trailing edge, as 0 (base) .. 1 (tip) positions */
  nicks: number[];
  /** Left-side saddle patch shape. */
  saddle: SaddleKind;
  /** 0..1, where the black intrusion sits along the saddle (front to back). */
  saddleAt?: number;
  /** Thin dark scratches/streaks through the saddle (0..3). */
  saddleScars?: number;
  /** 0..1, how bright/obvious the saddle patch is */
  saddleBrightness: number;
  /** Orcas: the eye patch. */
  eye?: EyePatch;
  /** Scars on the flank: cookie-cutter shark bites or rake marks from other orcas' teeth. */
  bodyScars?: 'cookie' | 'rake';
  /** Born this year: newborn orcas' white patches are orange-tinted. */
  calf?: boolean;
  /** Missing its near-side (left) pectoral fin. */
  noPec?: boolean;
  /** Humpbacks: the underside of the tail. */
  fluke?: FlukePattern;
  /** Real outline of the saddle patch (overrides `saddle` / `saddleAt` when present). */
  saddleShape?: SaddleShape;
  /** Whose measured saddle `saddleShape` is (its own, or a template for generated whales). */
  saddleFrom?: string;
  /** Which views come from real reference data rather than generation. */
  real?: { side?: boolean; eye?: boolean };
}

/** Height (FinFeatures.height) from which a fin reads as an adult male's tall one. */
export const TALL_FIN = 0.75;
/** Males this old have finished "sprouting": their fins are drawn tall at least. */
const GROWN_MALE_AGE = 22;

export interface WhaleProfile {
  /** ID as shown in game, the way it's said on the water (T65A, J35, BCY0324). */
  id: string;
  nickname?: string;
  species: Species;
  /** Pod + matriline (Residents), matriline (Bigg's), or "Travels solo". */
  group: string;
  sex?: 'M' | 'F' | 'unknown';
  birthYear?: number;
  features: FinFeatures;
  /** One fun, true fact a naturalist might share on the PA. */
  fact: string;
  verified: boolean;
  /** Hand-tuned, well-known whale (shows up more often on trips). */
  notable: boolean;
  /** Everything else known about this whale (family, traits, behaviors, stories). */
  catalog: CatalogWhale;
}

interface RosterEntry {
  /** Catalog ID or alias (T65A, BCY0324...). */
  id: string;
  /** Hand-tuned marks; anything left out is generated. */
  features: Partial<FinFeatures>;
  /** Override the catalog's fact. */
  fact?: string;
}

/** Famous whales with hand-tuned fins. They show up more often than the rest. */
const ROSTER: RosterEntry[] = [
  // ---- Southern Residents (J, K, L pods) -------------------------------------
  { id: 'J35', features: { height: 0.5, hook: 0.35, roundTip: 0.8, nicks: [], saddle: 'open', saddleBrightness: 0.8 } },
  { id: 'J27', features: { height: 0.95, hook: 0.05, roundTip: 0.6, nicks: [0.55], saddle: 'open', saddleBrightness: 0.7 } },
  { id: 'J26', features: { height: 0.92, hook: 0.15, roundTip: 0.5, nicks: [0.3, 0.7], saddle: 'open', saddleBrightness: 0.6 } },
  // Notch: one big notch mid-way up the trailing edge.
  { id: 'J47', features: { height: 0.8, hook: 0.05, roundTip: 0.55, nicks: [0.48, 0.5, 0.52], saddleBrightness: 0.75 } },
  { id: 'L87', features: { height: 0.9, hook: -0.05, roundTip: 0.55, nicks: [0.45], saddle: 'closed', saddleBrightness: 0.5 } },

  // ---- Bigg's (transient) killer whales: T-numbers ---------------------------
  // Jack: tall, straight adult-male fin. TODO: add his real nicks from reference photos.
  { id: 'T137A', features: { height: 0.97, hook: 0.08, roundTip: 0.15, nicks: [], saddle: 'closed', saddleBrightness: 0.95 } },
  { id: 'T137', features: { height: 0.45, hook: 0.4, roundTip: 0.15, nicks: [0.25, 0.5], saddle: 'closed', saddleBrightness: 0.85 } },
  // Chainsaw: a ragged, saw-toothed trailing edge.
  { id: 'T63', features: { height: 1, hook: 0, roundTip: 0.05, nicks: [0.22, 0.36, 0.5, 0.64, 0.78], saddle: 'closed', saddleBrightness: 0.8 } },
  { id: 'T65A', features: { height: 0.5, hook: 0.25, roundTip: 0.1, nicks: [0.6], saddle: 'closed', saddleBrightness: 0.9 } },
  { id: 'T36A', features: { height: 0.5, hook: 0.1, roundTip: 0.05, nicks: [], saddle: 'closed', saddleBrightness: 1 } },

  // ---- Humpbacks (ID'd by the fluke underside) -------------------------------
  { id: 'BCY0324', features: { height: 0.25, hook: 0.6, roundTip: 0.3, nicks: [0.4], saddle: 'none', saddleBrightness: 0 } },
];

const rosterByCatalogId = new Map<string, RosterEntry>();
for (const r of ROSTER) {
  const c = findWhale(r.id);
  if (!c) throw new Error(`Roster whale ${r.id} is not in the catalog`);
  rosterByCatalogId.set(c.id, r);
}

const isOrcaSpecies = (s: Species) => s === 'srkw' || s === 'biggs';

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

// Caches (declared before WHALES below is built).
const profiles = new Map<string, WhaleProfile>();
const FEATURES = new Map<string, FinFeatures>();
const POOL = new Map<Species, WhaleProfile[]>();
const TEMPLATES = new Map<Species, { id: string; open: boolean }[]>();

/** Profile for any catalog whale (by official, spoken or alternate ID). */
export function getWhale(id: string): WhaleProfile {
  const c = findWhale(id);
  if (!c) throw new Error(`Unknown whale ${id}`);
  let p = profiles.get(c.id);
  if (!p) {
    const r = rosterByCatalogId.get(c.id);
    p = {
      id: c.species === 'biggs' ? spokenId(c.id) : r?.id ?? c.id,
      nickname: c.names[0],
      species: c.species,
      group: groupLabel(c),
      sex: c.sex === '?' ? 'unknown' : c.sex,
      birthYear: c.born,
      features: featuresOf(c),
      fact: r?.fact ?? c.fact ?? c.notes[0] ?? `${c.names[0] ?? c.id} is part of the ${c.group}.`,
      verified: false,
      notable: !!r,
      catalog: c,
    };
    profiles.set(c.id, p);
  }
  return p;
}

/** The hand-tuned famous whales. */
export const WHALES: WhaleProfile[] = ROSTER.map((r) => getWhale(r.id));

function groupLabel(c: CatalogWhale): string {
  if (c.behaviors.includes('solo')) return 'often travels solo';
  if (c.species === 'srkw') return `${c.pod} pod, ${c.group}`;
  const g = getGroup(c.group);
  return g?.key ?? c.group;
}

/**
 * Whales you can photograph and identify: every living orca, and the living humpbacks seen in
 * the last ten years (the guide also lists humpbacks last seen decades ago).
 */
export function identifiable(species: Species): WhaleProfile[] {
  let list = POOL.get(species);
  if (!list) {
    list = CATALOG.filter((c) => c.species === species && isAlive(c) && canIdentify(c)).map((c) => getWhale(c.id));
    POOL.set(species, list);
  }
  return list;
}

function canIdentify(c: CatalogWhale) {
  if (isOrcaSpecies(c.species)) return true;
  if (c.species !== 'humpback') return false;
  const last = c.lastSeen ?? c.firstSeen;
  return last === undefined || last >= GAME_YEAR - 10;
}

/**
 * Who shows up on this trip. Orcas: a random family (each family equally likely, like
 * running into a matriline), then one of its members as the subject. Famous whales get a
 * bump so Jack and friends still turn up often. Gray and minke whales aren't ID'd (yet).
 */
export function pickEncounterWhale(species: Species, rand: () => number = Math.random): WhaleProfile | undefined {
  const pool = identifiable(species);
  if (!pool.length) return undefined;
  const notable = pool.filter((w) => w.notable);
  if (notable.length && rand() < 0.3) return notable[Math.floor(rand() * notable.length)];
  if (!isOrcaSpecies(species)) return pool[Math.floor(rand() * pool.length)];
  const families = [...new Set(pool.map((w) => w.catalog.group))];
  const family = families[Math.floor(rand() * families.length)];
  const members = pool.filter((w) => w.catalog.group === family);
  return members[Math.floor(rand() * members.length)];
}

// ---------------------------------------------------------------------------
// ID marks
// ---------------------------------------------------------------------------

/** Marks for a catalog whale. Computed a whole family at a time so relatives differ. */
function featuresOf(c: CatalogWhale): FinFeatures {
  if (!FEATURES.has(c.id)) {
    // Family order is fixed (catalog order), so each whale gets the same marks every time.
    const family = isOrcaSpecies(c.species) ? groupMembers(c.group, { living: false }) : [c];
    const done: FinFeatures[] = [];
    for (const m of family.includes(c) ? family : [c]) {
      if (FEATURES.has(m.id)) {
        done.push(FEATURES.get(m.id)!);
        continue;
      }
      let f = buildFeatures(m, 0);
      for (let attempt = 1; attempt < 40 && done.some((o) => tooAlike(f, o)); attempt++) f = buildFeatures(m, attempt);
      FEATURES.set(m.id, f);
      done.push(f);
    }
  }
  return FEATURES.get(c.id)!;
}

/** Generated marks, then the catalog's described traits, then the hand-tuned roster fin. */
function buildFeatures(c: CatalogWhale, attempt: number): FinFeatures {
  const f = generate(c, attempt);
  Object.assign(f, traitMarks(c));
  const r = rosterByCatalogId.get(c.id);
  if (r) {
    // Traits from the guide beat hand-tuned guesses for the saddle.
    const saddle = traitMarks(c).saddle;
    Object.assign(f, r.features);
    if (saddle) f.saddle = saddle;
  }
  // Measured fin cards beat everything for the fin and saddle.
  Object.assign(f, cardMarks(c, f));
  const eye = EYE_PATCHES[c.id];
  if (eye) Object.assign(f, { eye, real: { ...f.real, eye: true } });
  // No measured saddle: borrow a real one from the same ecotype, a little stretched and shifted.
  if (isOrcaSpecies(c.species) && !f.saddleShape) Object.assign(f, templateSaddle(c, f, attempt));
  // A grown male's fin is tall, whatever a fin card measured (a photo angle can foreshorten
  // it): the counting step relies on spotting the adult males.
  const age = c.born ? GAME_YEAR - c.born : 20;
  if (isOrcaSpecies(c.species) && c.sex === 'M' && age >= GROWN_MALE_AGE) f.height = Math.max(f.height, TALL_FIN + 0.05);
  return f;
}

function parseSaddle(saddle: string): [number, number][][] {
  return saddle.split(' ').map((col) =>
    col === '_' ? [] : col.split(',').map((r) => r.split(':').map((v) => Number(v) / 100) as [number, number]));
}

function templatesFor(species: Species) {
  let list = TEMPLATES.get(species);
  if (!list) {
    list = Object.entries(FIN_CARDS)
      .filter(([id, card]) => findWhale(id)?.species === species && !card.faint && card.saddle.includes(':'))
      // "Open" = a black finger splits the gray somewhere (two ranges in one column).
      .map(([id, card]) => ({ id, open: card.saddle.includes(',') }));
    TEMPLATES.set(species, list);
  }
  return list;
}

function templateSaddle(c: CatalogWhale, f: FinFeatures, attempt: number): Partial<FinFeatures> {
  const r = seeded(`${c.id}/saddle`, attempt);
  const all = templatesFor(c.species);
  if (!all.length) return {};
  // Match the guide's words: open / finger / hook / notch saddles have a black intrusion.
  const wantOpen = f.saddle !== 'closed' && f.saddle !== 'none';
  const pool = all.filter((t) => t.open === wantOpen).length ? all.filter((t) => t.open === wantOpen) : all;
  const t = pool[Math.floor(r() * pool.length)];
  const card = FIN_CARDS[t.id];
  const k = 0.85 + r() * 0.3;
  const cols = parseSaddle(card.saddle).map((col) => col.map(([a, b]) => [a * k, b * k] as [number, number]));
  return { saddleShape: { x0: SADDLE_X0 + (r() - 0.5) * 0.16, step: SADDLE_STEP, cols, edge: card.edge }, saddleFrom: t.id };
}

/** Fin + saddle from the measured fin cards (src/data/finCards.ts), if this whale has one. */
function cardMarks(c: CatalogWhale, f: FinFeatures): Partial<FinFeatures> {
  const card = FIN_CARDS[spokenId(c.id)];
  if (!card) return {};
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const out: Partial<FinFeatures> = {
    // Card fins: adult females ~1.0x as tall as the base is wide, big males ~1.6x.
    height: clamp(0.47 + (card.ratio - 1) * 0.85, 0.15, 1.05),
    hook: clamp(1.15 * card.lean - 0.08, -0.1, 0.6),
    // Fine nicks the card shows win; otherwise keep nicks the guide describes in words.
    nicks: card.nicks.length ? card.nicks : traitMarks(c).nicks ?? [],
    real: { ...f.real, side: true },
  };
  const cols = parseSaddle(card.saddle);
  if (cols.some((col) => col.length)) {
    out.saddleShape = { x0: SADDLE_X0, step: SADDLE_STEP, cols, edge: card.edge };
    out.saddleFrom = spokenId(c.id);
    out.saddleScars = card.scars ?? 0;
  }
  if (card.faint) out.saddleBrightness = 0.2;
  return out;
}

function seeded(id: string, attempt: number) {
  let seed = [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7 + attempt * 7919);
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function pickWeighted<T>(r: () => number, items: [T, number][]): T {
  let x = r() * items.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of items) if ((x -= w) < 0) return v;
  return items[items.length - 1][0];
}

/** Generated marks from age, sex and ecotype. */
function generate(c: CatalogWhale, attempt: number): FinFeatures {
  const r = seeded(c.id, attempt);
  const age = c.born ? GAME_YEAR - c.born : 20;
  if (!isOrcaSpecies(c.species)) {
    const f: FinFeatures = { height: 0.2 + r() * 0.1, hook: 0.5 + r() * 0.2, roundTip: 0.3, nicks: r() < 0.5 ? [0.3 + r() * 0.4] : [], saddle: 'none', saddleBrightness: 0 };
    if (c.species === 'humpback') {
      f.fluke = {
        white: pickWeighted(r, [[0.05, 1], [0.3, 2], [0.55, 2], [0.8, 2], [0.95, 1]]) + (r() - 0.5) * 0.15,
        seed: Math.floor(r() * 1e6),
        edge: r(),
        scars: r() < 0.35 ? 1 + Math.floor(r() * 2) : 0,
        chunk: r() < 0.12 ? (r() < 0.5 ? -1 : 1) : 0,
      };
    }
    return f;
  }
  const biggs = c.species === 'biggs';
  const adultMale = c.sex === 'M' && age >= 15;
  const height = age < 3 ? 0.25 : adultMale ? 0.85 + r() * 0.15 : c.sex === 'M' && age >= 10 ? 0.6 + r() * 0.15 : 0.42 + r() * 0.12;
  // Bigg's pick up more nicks (hunting seals and sea lions is rough work).
  const nickOdds = (age > 10 ? 3 : 1.5) * (biggs ? 1.3 : 1);
  const nicks = Array.from({ length: Math.floor(r() * nickOdds) }, () => 0.2 + r() * 0.6);
  const saddle: SaddleKind = biggs
    ? pickWeighted(r, [['closed', 70], ['finger', 12], ['notch', 10], ['open', 8]])
    : pickWeighted(r, [['closed', 30], ['open', 22], ['finger', 22], ['hook', 16], ['notch', 10]]);
  return {
    height,
    hook: adultMale ? r() * 0.1 : 0.15 + r() * 0.3,
    roundTip: biggs ? r() * 0.2 : 0.45 + r() * 0.4,
    nicks,
    saddle,
    saddleAt: 0.15 + r() * 0.7,
    saddleScars: r() < (biggs ? 0.3 : 0.15) ? 1 + Math.floor(r() * 2) : 0,
    saddleBrightness: biggs ? 0.75 + r() * 0.25 : 0.5 + r() * 0.4,
    // Ranges seen in the real eye patches (eyePatches.ts): nearly level, loaf-shaped, sizes vary a lot.
    eye: {
      size: 0.15 + r() * 0.8, len: 0.15 + r() * 0.75, tilt: 0.38 + r() * 0.24, taper: r() * 0.75, dome: r() * 0.7,
      front: r() < 0.25 ? 0.3 + r() * 0.3 : r() * 0.15, notch: r() < 0.08 ? 0.3 + r() * 0.4 : 0,
      frontNotch: r() < 0.15, spots: r() < 0.05 ? 1 + Math.floor(r() * 3) : 0,
    },
    bodyScars: biggs ? (r() < 0.2 ? 'cookie' : r() < 0.15 ? 'rake' : undefined) : r() < 0.1 ? 'rake' : undefined,
    calf: age <= 0,
  };
}

/**
 * Marks the ID guide describes in words. Saddles: the LEFT side when the text says which
 * side, or a description that covers both sides.
 */
export function traitMarks(c: CatalogWhale): Partial<FinFeatures> {
  const out: Partial<FinFeatures> = {};
  const clauses = c.traits.join('. ').toLowerCase().split(/[.;]/).map((s) => s.trim()).filter(Boolean);
  const saddleWords = /saddle|finger|hook|checkmark|notch|open|closed/;
  // "left saddle is a checkmark-shaped open hook, right is a finger saddle": keep only the left part.
  const left = clauses
    .filter((s) => /\bleft\b/.test(s) && !/pectoral/.test(s))
    .map((s) => {
      const seg = s.slice(s.search(/\bleft\b/));
      const r = seg.search(/\bright\b/);
      return r > 0 ? seg.slice(0, r) : seg;
    })
    .find((s) => saddleWords.test(s));
  const general = clauses.find((s) => /saddle/.test(s) && !/\bright\b|one saddle|one side|the other|\bleft\b/.test(s));
  const saddleText = left ?? general;
  if (saddleText) {
    if (/finger/.test(saddleText)) out.saddle = 'finger';
    else if (/hook|checkmark/.test(saddleText)) out.saddle = 'hook';
    else if (/notch/.test(saddleText)) out.saddle = 'notch';
    else if (/open/.test(saddleText)) out.saddle = 'open';
    else if (/closed|bump/.test(saddleText)) out.saddle = 'closed';
    if (/line|streak|scratch/.test(saddleText)) out.saddleScars = /lines|streaks/.test(saddleText) ? 2 : 1;
  }
  for (const s of clauses) {
    if (/saddle/.test(s)) continue;
    if (/saw-tooth|ragged/.test(s)) out.nicks = [0.22, 0.36, 0.5, 0.64, 0.78];
    else if (/(notch|nick)/.test(s) && /fin|trailing|top|middle/.test(s)) {
      const at = /middle/.test(s) ? 0.5 : /top/.test(s) ? 0.85 : /base|bottom/.test(s) ? 0.15 : 0.6;
      out.nicks = /prominent|big|large/.test(s) ? [at - 0.02, at, at + 0.02] : [at];
    }
    if (/pointed tip/.test(s)) out.roundTip = 0.1;
    if (/cookie-cutter/.test(s)) out.bodyScars = 'cookie';
    if (/missing the left pectoral/.test(s)) out.noPec = true;
  }
  if (/big eye patch/.test(clauses.join(' '))) out.eye = { size: 0.95, len: 0.55, tilt: 0.5, taper: 0.3, dome: 0.4, front: 0.1, notch: 0, frontNotch: false, spots: 0 };
  return out;
}

/** True if two family members would be too hard to tell apart in either view. */
function tooAlike(a: FinFeatures, b: FinFeatures): boolean {
  // Real marks are what they are (J44 and J45 really are look-alikes); only reroll generated ones.
  const side = !(a.real?.side && b.real?.side) && sideDistance(a, b) < 0.6;
  const eye = !(a.real?.eye && b.real?.eye) && !!a.eye && !!b.eye && eyeDistance(a.eye, b.eye) < 0.5;
  return side || eye;
}

export function sideDistance(a: FinFeatures, b: FinFeatures): number {
  const nickDiff = Math.abs(a.nicks.length - b.nicks.length) * 0.35
    + (a.nicks.length && b.nicks.length ? Math.abs(Math.min(...a.nicks) - Math.min(...b.nicks)) : 0);
  return Math.abs(a.height - b.height) * 2 + Math.abs(a.hook - b.hook) + nickDiff
    + (a.saddleShape && b.saddleShape
      ? (a.saddleFrom !== b.saddleFrom ? 0.6 : Math.abs(a.saddleShape.x0 - b.saddleShape.x0) * 3)
      : a.saddle !== b.saddle ? 0.6 : Math.abs((a.saddleAt ?? 0.5) - (b.saddleAt ?? 0.5)))
    + Math.abs((a.saddleScars ?? 0) - (b.saddleScars ?? 0)) * 0.3
    + (a.bodyScars !== b.bodyScars ? 0.3 : 0);
}

export function eyeDistance(a: EyePatch, b: EyePatch): number {
  return Math.abs(a.size - b.size) * 1.5 + Math.abs(a.len - b.len) + Math.abs(a.tilt - b.tilt) * 2
    + Math.abs(a.taper - b.taper) * 0.6 + Math.abs(a.dome - b.dome) * 0.5 + Math.abs(a.front - b.front) * 0.5
    + (!!a.notch !== !!b.notch ? 0.6 : Math.abs(a.notch - b.notch))
    + (a.frontNotch !== b.frontNotch ? 0.5 : 0) + Math.min(1, Math.abs(a.spots - b.spots)) * 0.5;
}

/** Best view to show for an ID: humpbacks by fluke, orcas by fin/saddle unless asked. */
export function viewFor(w: WhaleProfile, wanted?: string): IdView {
  if (wanted === 'fluke' && w.features.fluke) return 'fluke';
  if (wanted === 'eye' && w.features.eye) return 'eye';
  return 'side';
}

// ---------------------------------------------------------------------------
// Group make-up (the photo-ID counting step)
// ---------------------------------------------------------------------------

/** What you can tell about an orca from a photo at a glance. */
export type WhaleClass = 'adultMale' | 'femJuv' | 'calf';

export const CLASS_LABEL: Record<WhaleClass, string> = {
  adultMale: 'Adult male',
  femJuv: 'Female / juvenile',
  calf: 'Calf',
};

/**
 * By what the photo shows: a calf is small (2 years old or younger; the camera draws them at
 * half size, newborns with peach-tinted patches), an adult male has the tall fin, and
 * everyone else (females, juveniles, young males still "sprouting") looks alike.
 */
export function whaleClass(w: WhaleProfile): WhaleClass {
  const age = w.birthYear ? GAME_YEAR - w.birthYear : 20;
  if (age <= 2) return 'calf';
  if (w.sex !== 'F' && w.features.height >= TALL_FIN) return 'adultMale';
  return 'femJuv';
}

/** How many of each class a family has (living members). */
export function familyRoster(group: string): Record<WhaleClass, number> {
  const out: Record<WhaleClass, number> = { adultMale: 0, femJuv: 0, calf: 0 };
  for (const c of groupMembers(group)) out[whaleClass(getWhale(c.id))]++;
  return out;
}
