import type { Species } from './whales';

/** What a whale can be scripted to do in the Photo close-up (see PhotoScene's modes). */
export type ScriptedMove = 'surface' | 'quick' | 'breach' | 'spyhop' | 'lunge' | 'fluke' | 'porpoise' | 'dive';

export interface SpecialTrip {
  /** Shown nowhere; for us. */
  title: string;
  /** The trip's first sighting is this whale (and its family). */
  species: Species;
  whaleId: string;
  /** Photo: the subject's surfacings after the first (always a plain one), in order. */
  moves?: ScriptedMove[];
  /** Photo: the group hunts partway through. */
  hunt?: boolean;
}

/**
 * The first trips on a device are hand-picked, so a first-time player sees a bit of
 * everything: Residents, a Bigg's hunt, a humpback fluke, Jack's breach, and a finale.
 * After these, trips are random again. Index = trips already finished.
 */
export const SPECIAL_TRIPS: SpecialTrip[] = [
  { title: "Southern Residents: Tahlequah's family", species: 'srkw', whaleId: 'J35', moves: ['surface', 'surface', 'spyhop'] },
  { title: "Bigg's hunt: the T65As", species: 'biggs', whaleId: 'T65A', hunt: true },
  { title: 'Big Mama the humpback', species: 'humpback', whaleId: 'BCY0324', moves: ['dive', 'lunge', 'dive'] },
  { title: 'Jack, breaching', species: 'biggs', whaleId: 'T137A', moves: ['breach', 'surface', 'breach'] },
  { title: 'Finale: K pod, Yoda and family', species: 'srkw', whaleId: 'K36', moves: ['spyhop', 'breach', 'surface'] },
];

/** The trip that ends with the gift (1-based: the 5th trip). */
export const GIFT_TRIP = SPECIAL_TRIPS.length;
