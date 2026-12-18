// Types for the whale catalog: every individual named in the regional ID guides, with
// family links, ID traits and behaviors. The photo-ID roster (src/data/whales.ts) picks
// a few of these and adds drawable fin data; future features (family encounters, a
// flip-through ID guide, behavior events) can query the whole catalog.

import type { Species } from '../whales';

export type Sex = 'M' | 'F' | '?';

/**
 * As the guide reported it on its as-of date:
 * - alive: on the current roster
 * - deceased: listed as a past member / confirmed dead
 * - presumed-deceased: not seen for a long time, guide presumes dead
 * - missing: not seen recently, guide still hopeful
 * - unconfirmed: reported (often a new calf) but not yet confirmed by researchers
 */
export type Status = 'alive' | 'deceased' | 'presumed-deceased' | 'missing' | 'unconfirmed';

/** How exact the birth year is. */
export type BirthPrecision = 'exact' | 'about' | 'before';

/**
 * Behavior tags that game features can key off. Keep them factual: only tag a whale when
 * a source describes it doing this.
 */
export type Behavior =
  | 'solo' // usually travels alone (lone male, roaming individual)
  | 'independent' // often splits off from its family for a while
  | 'breacher' // known for breaching
  | 'boat-showoff' // known for putting on a show near boats
  | 'babysitter' // looks after other whales' calves
  | 'matriarch' // leads a family group or pod
  | 'pod-switcher' // has traveled with other pods or families
  | 'adopter' // has taken in orphaned whales
  | 'hunter' // notable hunting behavior
  | 'playful' // known for play
  | 'lunge-feeder'
  | 'shallow-feeder' // gray whales feeding on tidal flats
  | 'early-arrival' // shows up before the rest of its group each season
  | 'vulnerable' // listed in poor body condition
  | 'stranded' // has live-stranded and survived
  | 'grieving'; // documented carrying a dead calf

export interface CatalogWhale {
  /** Official ID as written in the guide (T-numbers use the 3-digit form, e.g. T002C). */
  id: string;
  /** Nicknames, most common first. */
  names: string[];
  species: Species;
  sex: Sex;
  born?: number;
  bornPrecision?: BirthPrecision;
  died?: number;
  status: Status;
  /** Family group key, e.g. 'J17s', 'T137s', 'Sounders'. */
  group: string;
  /** SRKW pod ('J' | 'K' | 'L'). */
  pod?: string;
  mother?: string;
  father?: string;
  /** Other catalog IDs (e.g. BCY0324 for a humpback with a CRC number). */
  altIds?: string[];
  /** Humpback breeding-ground crossmatch (Hawaii, Mexico, ...). */
  breedingGround?: string;
  /** Gray whales: first year seen in Puget Sound. */
  firstSeen?: number;
  /** Gray whales: most recent year seen in Puget Sound. */
  lastSeen?: number;
  /** Visual ID marks: fin shape, nicks, saddle patch, scars, eye patch. */
  traits: string[];
  behaviors: Behavior[];
  /** Individuals or group keys this whale is often seen with. */
  travelsWith: string[];
  /** One PA-ready fun fact (paraphrased, true per the source). */
  fact?: string;
  /** Everything else worth knowing: history, stories, name origin. */
  notes: string[];
  /** Source key (see SOURCES). */
  source: SourceKey;
}

/** A family group: matriline (orcas), pod subgroup, or a named regional group. */
export interface WhaleGroup {
  key: string;
  species: Species;
  pod?: string;
  /** Eldest living female, or the namesake if she has died. */
  matriarch?: string;
  /** Other groups often seen traveling with this one. */
  travelsWith: string[];
  notes: string[];
}

export type SourceKey = 'owps-biggs' | 'oc-srkw' | 'owps-humpbacks' | 'owps-grays' | 'obi' | 'field';

export interface Source {
  title: string;
  url: string;
  /** When the guide was read; statuses are "as of" this date. */
  asOf: string;
}

/** Extra info layered onto a row. */
export interface Details {
  traits?: string[];
  behaviors?: Behavior[];
  travelsWith?: string[];
  fact?: string;
  notes?: string[];
  /** Override the parsed status / mother (e.g. an unconventional T-number). */
  status?: Status;
  mother?: string;
  father?: string;
}
