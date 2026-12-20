// The whale catalog: every individual in the regional ID guides, with family links,
// traits, behaviors and stories. Query it with the helpers below.
//
// ⚠️ Same rule as whales.ts: this is transcribed from public guides and has NOT been
// checked by a naturalist. Statuses change every year (births, deaths, wanderers).
// Never copy guide photos into the repo; notes here are paraphrased facts.

import type { Species } from '../whales';
import type { Behavior, CatalogWhale, Source, SourceKey, WhaleGroup } from './types';
import { BIGGS } from './biggs';
import { SRKW } from './srkw';
import { HUMPBACKS } from './humpbacks';
import { GRAYS } from './grays';

export type { Behavior, CatalogWhale, Status, WhaleGroup } from './types';

export const SOURCES: Record<SourceKey, Source> = {
  'owps-biggs': {
    title: "Our Wild Puget Sound: Meet the Transient Orcas (Bigg's Killer Whales) of Puget Sound",
    url: 'https://www.ourwildpugetsound.com/journal/meet-the-transient-orcas-biggs-killer-whales-of-puget-sound',
    asOf: '2026-12-17',
  },
  'oc-srkw': {
    title: 'Orca Conservancy: Meet the Southern Resident killer whales',
    url: 'https://www.orcaconservancy.org/meet-the-southern-residents',
    asOf: '2026-12-17',
  },
  'owps-humpbacks': {
    title: 'Our Wild Puget Sound: Humpback Whales of Puget Sound',
    url: 'https://www.ourwildpugetsound.com/journal/humpback-whales-of-puget-sound',
    asOf: '2026-12-17',
  },
  'owps-grays': {
    title: 'Our Wild Puget Sound: Puget Sound Gray Whales',
    url: 'https://www.ourwildpugetsound.com/journal/the-sounders-gray-whales-of-puget-sound',
    asOf: '2026-12-17',
  },
  obi: {
    title: 'Orca Behavior Institute: This is T137A Jack',
    url: 'https://www.orcabehaviorinstitute.org/orca-updates/this-is-t137a-jack-a-24-year-old-adult-male-biggs-killer-whale',
    asOf: '2026-12-17',
  },
  field: { title: 'Crew knowledge (unpublished)', url: '', asOf: '2026-12-17' },
};

const ALL = [...SRKW, ...BIGGS, ...HUMPBACKS, ...GRAYS];

export const CATALOG: CatalogWhale[] = ALL.flatMap((g) => g.whales);
export const GROUPS: WhaleGroup[] = ALL.map((g) => g.group);

const byId = new Map<string, CatalogWhale>();
for (const w of CATALOG) {
  byId.set(normalize(w.id), w);
  for (const alt of w.altIds ?? []) byId.set(normalize(alt), w);
}
const groupByKey = new Map(GROUPS.map((g) => [g.key, g]));

/** "T2C" and "T002C" both mean the same whale; store the padded form. */
function normalize(id: string) {
  const m = id.toUpperCase().match(/^T(\d{1,3})([A-Z0-9]*)$/);
  return m ? `T${m[1].padStart(3, '0')}${m[2]}` : id.toUpperCase();
}

/** Look up by official ID, spoken ID ("T137A", "T2C") or an alternate catalog ID ("BCY0324"). */
export function findWhale(id: string): CatalogWhale | undefined {
  return byId.get(normalize(id));
}

export function getGroup(key: string): WhaleGroup | undefined {
  return groupByKey.get(key);
}

/** The name people use on the water: "T137A 'Jack'", "J35 'Tahlequah'", "CRC-16446". */
export function displayName(w: CatalogWhale): string {
  return w.names.length ? `${w.id} "${w.names[0]}"` : w.id;
}

/** "T2C" style (drops the zero padding), the way people say Bigg's IDs out loud. */
export function spokenId(id: string): string {
  return id.replace(/^T0{1,2}(\d)/, 'T$1');
}

export const isAlive = (w: CatalogWhale) => w.status === 'alive';

/** In-game year, for ages (whales born this year are calves). */
export const GAME_YEAR = 2026;

export function children(id: string): CatalogWhale[] {
  const w = findWhale(id);
  const keys = new Set([w?.id ?? id, ...(w?.altIds ?? [])]);
  return CATALOG.filter((c) => c.mother !== undefined && keys.has(c.mother));
}

export function mother(id: string): CatalogWhale | undefined {
  const m = findWhale(id)?.mother;
  return m ? findWhale(m) : undefined;
}

export function siblings(id: string): CatalogWhale[] {
  const w = findWhale(id);
  if (!w?.mother) return [];
  return CATALOG.filter((c) => c.mother === w.mother && c.id !== w.id);
}

export function groupMembers(key: string, { living = true } = {}): CatalogWhale[] {
  return CATALOG.filter((c) => c.group === key && (!living || isAlive(c)));
}

export function withBehavior(b: Behavior, species?: Species): CatalogWhale[] {
  return CATALOG.filter((c) => c.behaviors.includes(b) && isAlive(c) && (!species || c.species === species));
}

/**
 * Who you'd plausibly see together with this whale on a given day: nobody for a solo whale
 * (or his usual buddy), otherwise his living family group. Doesn't include the whale itself.
 * Humpbacks and grays don't travel in families: only a mother with this year's calf.
 */
export function travelCompanions(id: string): CatalogWhale[] {
  const w = findWhale(id);
  if (!w) return [];
  if (w.species !== 'srkw' && w.species !== 'biggs') {
    const calf = (c: CatalogWhale) => isAlive(c) && !!c.born && c.born >= GAME_YEAR - 1;
    if (calf(w)) return [mother(w.id)].filter((m): m is CatalogWhale => !!m && isAlive(m));
    return children(w.id).filter(calf);
  }
  if (w.behaviors.includes('solo')) {
    return w.travelsWith
      .map((t) => findWhale(t))
      .filter((c): c is CatalogWhale => !!c && isAlive(c) && c.behaviors.includes('solo'));
  }
  return groupMembers(w.group).filter((c) => c.id !== w.id);
}

/**
 * Data sanity: duplicate IDs, family links that point at a different species, groups that
 * reference missing groups/whales. Parents outside the catalog (e.g. T025, a humpback's
 * mother known only by name) are allowed. Exposed to `npm run verify` via window.__catalog.
 */
export function catalogProblems(): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const w of CATALOG) {
    for (const key of [w.id, ...(w.altIds ?? [])].map(normalize)) {
      if (seen.has(key)) problems.push(`duplicate ID ${key} (${seen.get(key)} and ${w.id})`);
      seen.set(key, w.id);
    }
    for (const rel of [w.mother, w.father]) {
      const r = rel ? findWhale(rel) : undefined;
      if (r && r.species !== w.species) problems.push(`${w.id}: parent ${r.id} is a different species`);
    }
    if (w.mother && w.born && findWhale(w.mother)?.born && findWhale(w.mother)!.born! >= w.born) {
      problems.push(`${w.id}: born ${w.born}, not after mother ${w.mother}`);
    }
    for (const t of w.travelsWith) if (!findWhale(t) && !groupByKey.has(t)) problems.push(`${w.id}: travelsWith unknown ${t}`);
  }
  for (const g of GROUPS) {
    if (g.matriarch && !findWhale(g.matriarch)) problems.push(`group ${g.key}: unknown matriarch ${g.matriarch}`);
    for (const t of g.travelsWith) if (!groupByKey.has(t) && !findWhale(t)) problems.push(`group ${g.key}: travelsWith unknown ${t}`);
  }
  return problems;
}
