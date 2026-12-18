// Whale catalog used by the Photo-ID mechanic.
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
  id: string;
  nickname?: string;
  species: Species;
  /** Pod (Residents) or matriline (Bigg's) */
  group: string;
  sex?: 'M' | 'F' | 'unknown';
  birthYear?: number;
  features: FinFeatures;
  /** One fun, true fact a naturalist might share on the PA. */
  fact: string;
  verified: boolean;
}

export const WHALES: WhaleProfile[] = [
  // ---- Southern Residents (J, K, L pods) -------------------------------------
  {
    id: 'J35', nickname: 'Tahlequah', species: 'srkw', group: 'J pod', sex: 'F', birthYear: 1998,
    features: { height: 0.5, hook: 0.35, roundTip: 0.8, nicks: [], saddle: 'open', saddleBrightness: 0.8 },
    fact: 'In 2018 she carried her calf who died for 17 days and ~1,000 miles — a "tour of grief" seen around the world.',
    verified: false,
  },
  {
    id: 'J27', nickname: 'Blackberry', species: 'srkw', group: 'J pod', sex: 'M', birthYear: 1991,
    features: { height: 0.95, hook: 0.05, roundTip: 0.6, nicks: [0.55], saddle: 'closed', saddleBrightness: 0.7 },
    fact: 'TODO: add a Blackberry fact (check with an ID guide).',
    verified: false,
  },
  {
    id: 'J26', nickname: 'Mike', species: 'srkw', group: 'J pod', sex: 'M', birthYear: 1991,
    features: { height: 0.92, hook: 0.15, roundTip: 0.5, nicks: [0.3, 0.7], saddle: 'open', saddleBrightness: 0.6 },
    fact: 'TODO: add a Mike fact (check with an ID guide).',
    verified: false,
  },
  {
    id: 'L87', nickname: 'Onyx', species: 'srkw', group: 'L pod', sex: 'M', birthYear: 1992,
    features: { height: 0.9, hook: -0.05, roundTip: 0.55, nicks: [0.45], saddle: 'closed', saddleBrightness: 0.5 },
    fact: 'An L-pod male who has spent years traveling with other pods after losing his own family members.',
    verified: false,
  },

  // ---- Bigg's (transient) killer whales — T-numbers --------------------------
  {
    id: 'T65A', species: 'biggs', group: 'T65A matriline', sex: 'F',
    features: { height: 0.5, hook: 0.25, roundTip: 0.1, nicks: [0.6], saddle: 'closed', saddleBrightness: 0.9 },
    fact: "Bigg's eat marine mammals (seals, sea lions, porpoises), so they're often quiet hunters.",
    verified: false,
  },
  {
    id: 'T137', species: 'biggs', group: 'T137 matriline', sex: 'F',
    features: { height: 0.45, hook: 0.4, roundTip: 0.15, nicks: [0.25, 0.5], saddle: 'closed', saddleBrightness: 0.85 },
    fact: 'TODO: add a T137 fact.',
    verified: false,
  },
  {
    id: 'T36A', species: 'biggs', group: 'T36A matriline', sex: 'F',
    features: { height: 0.5, hook: 0.1, roundTip: 0.05, nicks: [], saddle: 'closed', saddleBrightness: 1 },
    fact: 'TODO: add a T36A fact.',
    verified: false,
  },

  // ---- Humpbacks (ID'd by fluke underside; fin used as a stand-in for now) ----
  {
    id: 'BCY0324', nickname: 'Big Mama', species: 'humpback', group: 'Salish Sea humpbacks', sex: 'F',
    features: { height: 0.25, hook: 0.6, roundTip: 0.3, nicks: [0.4], saddle: 'none', saddleBrightness: 0 },
    fact: "One of the humpbacks credited with the 'humpback comeback' to the Salish Sea, with many calves.",
    verified: false,
  },
];

export function whalesBySpecies(species: Species): WhaleProfile[] {
  return WHALES.filter((w) => w.species === species);
}

export function getWhale(id: string): WhaleProfile {
  const w = WHALES.find((x) => x.id === id);
  if (!w) throw new Error(`Unknown whale ${id}`);
  return w;
}
