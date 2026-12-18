// Photo-ID roster: the whales the game can draw and ask you to identify.
//
// Each entry points at the full catalog (src/data/catalog/), where names, family, traits,
// behaviors and facts live. This file only adds what the art needs: the fin shape.
//
// ⚠️ ACCURACY: Every entry has `verified: false` until it has been checked against a
// current ID guide (Center for Whale Research census, Orca Conservancy, Our Wild Puget
// Sound / Bigg's ID guides, Happywhale for humpbacks). Whales are born and die every
// year — confirm each whale is alive and its details are current before the game ships.
//
// The fin/saddle `features` are drawn procedurally (see src/art/whaleArt.ts). Tune the
// numbers by eyeballing reference photos so each whale's fin looks like the real one,
// WITHOUT copying the photos themselves into the game (see docs/DEVELOPMENT_PLAN.md,
// "Art & photo rights").

import { findWhale, getGroup, spokenId, type CatalogWhale } from './catalog';

export type Species = 'srkw' | 'biggs' | 'humpback' | 'gray' | 'minke';

export const SPECIES_LABEL: Record<Species, string> = {
  srkw: 'Southern Resident killer whale',
  biggs: "Bigg's (transient) killer whale",
  humpback: 'Humpback whale',
  gray: 'Gray whale',
  minke: 'Minke whale',
};

export interface FinFeatures {
  /** 0..1 — tall adult-male fins ~0.9+, females/juveniles ~0.4-0.6 */
  height: number;
  /** -1..1 — how much the tip hooks back (positive = more falcate/curved) */
  hook: number;
  /** 0..1 — 0 = pointy tip (typical Bigg's), 1 = rounded tip (more typical of Residents) */
  roundTip: number;
  /** Nicks along the trailing edge, as 0 (base) .. 1 (tip) positions */
  nicks: number[];
  /** Saddle patch style; 'open' has a black intrusion into the gray */
  saddle: 'closed' | 'open' | 'none';
  /** 0..1 — how bright/obvious the saddle patch is */
  saddleBrightness: number;
}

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
  /** Everything else known about this whale (family, traits, behaviors, stories). */
  catalog: CatalogWhale;
}

interface RosterEntry {
  /** Catalog ID or alias (T65A, BCY0324...). */
  id: string;
  features: FinFeatures;
  /** Override the catalog's fact. */
  fact?: string;
}

const ROSTER: RosterEntry[] = [
  // ---- Southern Residents (J, K, L pods) -------------------------------------
  { id: 'J35', features: { height: 0.5, hook: 0.35, roundTip: 0.8, nicks: [], saddle: 'open', saddleBrightness: 0.8 } },
  { id: 'J27', features: { height: 0.95, hook: 0.05, roundTip: 0.6, nicks: [0.55], saddle: 'open', saddleBrightness: 0.7 } },
  { id: 'J26', features: { height: 0.92, hook: 0.15, roundTip: 0.5, nicks: [0.3, 0.7], saddle: 'open', saddleBrightness: 0.6 } },
  // Notch: one big notch mid-way up the trailing edge.
  { id: 'J47', features: { height: 0.8, hook: 0.05, roundTip: 0.55, nicks: [0.48, 0.5, 0.52], saddle: 'open', saddleBrightness: 0.75 } },
  { id: 'L87', features: { height: 0.9, hook: -0.05, roundTip: 0.55, nicks: [0.45], saddle: 'closed', saddleBrightness: 0.5 } },

  // ---- Bigg's (transient) killer whales — T-numbers --------------------------
  // Jack: tall, straight adult-male fin. TODO: add his real nicks from reference photos.
  { id: 'T137A', features: { height: 0.97, hook: 0.08, roundTip: 0.15, nicks: [], saddle: 'closed', saddleBrightness: 0.95 } },
  { id: 'T137', features: { height: 0.45, hook: 0.4, roundTip: 0.15, nicks: [0.25, 0.5], saddle: 'closed', saddleBrightness: 0.85 } },
  // Chainsaw: a ragged, saw-toothed trailing edge.
  { id: 'T63', features: { height: 1, hook: 0, roundTip: 0.05, nicks: [0.22, 0.36, 0.5, 0.64, 0.78], saddle: 'closed', saddleBrightness: 0.8 } },
  { id: 'T65A', features: { height: 0.5, hook: 0.25, roundTip: 0.1, nicks: [0.6], saddle: 'closed', saddleBrightness: 0.9 } },
  { id: 'T36A', features: { height: 0.5, hook: 0.1, roundTip: 0.05, nicks: [], saddle: 'closed', saddleBrightness: 1 } },

  // ---- Humpbacks (ID'd by fluke underside; fin used as a stand-in for now) ----
  { id: 'BCY0324', features: { height: 0.25, hook: 0.6, roundTip: 0.3, nicks: [0.4], saddle: 'none', saddleBrightness: 0 } },
];

export const WHALES: WhaleProfile[] = ROSTER.map(toProfile);

function toProfile(r: RosterEntry): WhaleProfile {
  const c = findWhale(r.id);
  if (!c) throw new Error(`Roster whale ${r.id} is not in the catalog`);
  return {
    id: c.species === 'biggs' ? spokenId(c.id) : r.id,
    nickname: c.names[0],
    species: c.species,
    group: groupLabel(c),
    sex: c.sex === '?' ? 'unknown' : c.sex,
    birthYear: c.born,
    features: r.features,
    fact: r.fact ?? c.fact ?? c.notes[0] ?? `${c.names[0] ?? c.id} is part of the ${c.group}.`,
    verified: false,
    catalog: c,
  };
}

function groupLabel(c: CatalogWhale): string {
  if (c.behaviors.includes('solo')) return 'often travels solo';
  if (c.species === 'srkw') return `${c.pod} pod, ${c.group}`;
  const g = getGroup(c.group);
  return g?.key ?? c.group;
}

export function whalesBySpecies(species: Species): WhaleProfile[] {
  return WHALES.filter((w) => w.species === species);
}

/**
 * Roster whale by ID, or — for any other catalog whale (a roster whale's family member who
 * surfaced in the photo) — a profile with a stand-in fin generated from its age, sex and
 * ecotype. Generated fins are seeded by ID, so the same whale always looks the same.
 */
export function getWhale(id: string): WhaleProfile {
  const w = WHALES.find((x) => x.id === id) ?? WHALES.find((x) => findWhale(id) === x.catalog);
  if (w) return w;
  const c = findWhale(id);
  if (!c) throw new Error(`Unknown whale ${id}`);
  return toProfile({ id: c.species === 'biggs' ? spokenId(c.id) : c.id, features: standInFin(c) });
}

/** In-game year, for ages (whales born this year are calves). */
export const GAME_YEAR = 2026;

/** Rough fin for a whale with no hand-tuned features: tall for adult males, small for calves. */
export function standInFin(c: CatalogWhale): FinFeatures {
  let seed = [...c.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const age = c.born ? GAME_YEAR - c.born : 20;
  const orca = c.species === 'srkw' || c.species === 'biggs';
  if (!orca) return { height: 0.2 + r() * 0.1, hook: 0.5 + r() * 0.2, roundTip: 0.3, nicks: r() < 0.5 ? [0.3 + r() * 0.4] : [], saddle: 'none', saddleBrightness: 0 };
  const adultMale = c.sex === 'M' && age >= 15;
  const height = age < 3 ? 0.25 : adultMale ? 0.85 + r() * 0.15 : c.sex === 'M' && age >= 10 ? 0.6 + r() * 0.15 : 0.42 + r() * 0.12;
  const nicks = Array.from({ length: Math.floor(r() * (age > 10 ? 3 : 1.5)) }, () => 0.2 + r() * 0.6);
  return {
    height,
    hook: adultMale ? r() * 0.1 : 0.15 + r() * 0.3,
    roundTip: c.species === 'srkw' ? 0.45 + r() * 0.4 : r() * 0.2,
    nicks,
    saddle: c.species === 'srkw' && r() < 0.5 ? 'open' : 'closed',
    saddleBrightness: 0.55 + r() * 0.4,
  };
}
