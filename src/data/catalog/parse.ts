// Compact row format for catalog data, so the guide transcriptions stay readable:
//
//   'T137A | Jack | M | 2002'
//   'T002C2 | Tumbo | M | 2005-2020'          died 2020
//   'T007B1 | | ? | 1995-?'                    died, year unknown
//   'T010 | Langara | F | <1964'               born before 1964
//   'T028 | Khaz | F | ~1972'                  born around 1972
//   'J47 | Notch | M | 2010 | mom=J35'
//   'CRC-15122 | Big Mama | F | | alt=BCY0324 bg=Hawaii'
//   'CRC21 | Shackleton | M | | seen=1990-2023'
//
// Fields: id | names (slash-separated) | sex (M/F/?) | born | key=value options.
// Options: mom, dad, status, alt (comma list), bg (breeding ground), seen (first-last).
// Bigg's mothers are inferred from the T-number (T046B1A's mother is T046B1) unless given.

import type { Species } from '../whales';
import type { CatalogWhale, Details, Sex, SourceKey, Status, WhaleGroup } from './types';

export interface GroupDef {
  key: string;
  species: Species;
  pod?: string;
  matriarch?: string;
  travelsWith?: string[];
  notes?: string[];
  /** Current members (status defaults to alive). */
  members: string[];
  /** Past members (status defaults to deceased). */
  past?: string[];
  details?: Record<string, Details>;
  source: SourceKey;
}

export function defineGroup(def: GroupDef): { group: WhaleGroup; whales: CatalogWhale[] } {
  const rows = [
    ...def.members.map((r) => parseRow(r, 'alive')),
    ...(def.past ?? []).map((r) => parseRow(r, 'deceased')),
  ];
  const whales = rows.map((row): CatalogWhale => {
    const d = def.details?.[row.id] ?? {};
    return {
      id: row.id,
      names: row.names,
      species: def.species,
      sex: row.sex,
      born: row.born,
      bornPrecision: row.bornPrecision,
      died: row.died,
      status: d.status ?? row.status,
      group: def.key,
      pod: def.pod,
      mother: d.mother ?? row.mom ?? (def.species === 'biggs' ? tNumberMother(row.id) : undefined),
      father: d.father ?? row.dad,
      altIds: row.alt,
      breedingGround: row.bg,
      firstSeen: row.firstSeen,
      lastSeen: row.lastSeen,
      traits: d.traits ?? [],
      behaviors: d.behaviors ?? [],
      travelsWith: d.travelsWith ?? [],
      fact: d.fact,
      notes: d.notes ?? [],
      source: def.source,
    };
  });
  for (const id of Object.keys(def.details ?? {})) {
    if (!whales.some((w) => w.id === id)) throw new Error(`Catalog ${def.key}: details for unknown whale ${id}`);
  }
  return {
    group: {
      key: def.key,
      species: def.species,
      pod: def.pod,
      matriarch: def.matriarch,
      travelsWith: def.travelsWith ?? [],
      notes: def.notes ?? [],
    },
    whales,
  };
}

interface Row {
  id: string;
  names: string[];
  sex: Sex;
  born?: number;
  bornPrecision?: 'exact' | 'about' | 'before';
  died?: number;
  status: Status;
  mom?: string;
  dad?: string;
  alt?: string[];
  bg?: string;
  firstSeen?: number;
  lastSeen?: number;
}

function parseRow(text: string, defaultStatus: Status): Row {
  const [id, names = '', sex = '?', born = '', opts = ''] = text.split('|').map((s) => s.trim());
  if (!id) throw new Error(`Catalog row without an ID: "${text}"`);
  if (sex !== 'M' && sex !== 'F' && sex !== '?') throw new Error(`Catalog ${id}: bad sex "${sex}"`);
  const row: Row = {
    id,
    names: names ? names.split('/').map((n) => n.trim()).filter(Boolean) : [],
    sex,
    status: defaultStatus,
  };

  // Born: 2002 | ~1972 | <1964 | 1961-2013 | 1998-?
  const m = born.match(/^([~<]?)(\d{4})?(?:-(\d{4}|\?))?$/);
  if (!m) throw new Error(`Catalog ${id}: bad born "${born}"`);
  if (m[2]) {
    row.born = Number(m[2]);
    row.bornPrecision = m[1] === '~' ? 'about' : m[1] === '<' ? 'before' : 'exact';
  }
  if (m[3]) {
    row.status = defaultStatus === 'alive' ? 'deceased' : defaultStatus;
    if (m[3] !== '?') row.died = Number(m[3]);
  }

  for (const opt of opts.split(/\s+/).filter(Boolean)) {
    const [k, v] = opt.split('=');
    if (!v) throw new Error(`Catalog ${id}: bad option "${opt}"`);
    if (k === 'mom') row.mom = v;
    else if (k === 'dad') row.dad = v;
    else if (k === 'status') row.status = v as Status;
    else if (k === 'alt') row.alt = v.split(',');
    else if (k === 'bg') row.bg = v.replace(/_/g, ' ');
    else if (k === 'seen') {
      const [a, b] = v.split('-');
      row.firstSeen = Number(a);
      if (b) row.lastSeen = Number(b);
    } else throw new Error(`Catalog ${id}: unknown option "${k}"`);
  }
  return row;
}

/** T046B1A → T046B1; T137A → T137; T137 → undefined. */
export function tNumberMother(id: string): string | undefined {
  const m = id.match(/^(T\d{3})([A-Z0-9]*)$/);
  if (!m) return undefined;
  const parts = m[2].match(/[A-Z]|\d+/g) ?? [];
  if (!parts.length) return undefined;
  return m[1] + parts.slice(0, -1).join('');
}
