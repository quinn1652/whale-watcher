// Labels for the full chart view. Island positions come from OpenStreetMap
// (src/data/coastline.json); towns and water bodies are hand-placed label spots.

import COAST from './coastline.json';

export type LabelKind = 'island' | 'water' | 'town';
export interface MapLabel { name: string; lat: number; lon: number; kind: LabelKind }

/** Islands to label (by OSM name) — the rest of the 200+ named rocks would just be clutter. */
const ISLANDS = [
  'San Juan Island', 'Orcas Island', 'Lopez Island', 'Shaw Island', 'Fidalgo Island', 'Guemes Island',
  'Cypress Island', 'Blakely Island', 'Decatur Island', 'Stuart Island', 'Spieden Island', 'Henry Island',
  'Sucia Island', 'Lummi Island', 'Waldron Island', 'Sinclair Island', 'Saturna Island', 'Sidney Island',
  'South Pender Island',
];

const short = (n: string) => n.replace(/ Island$/, '').replace(/ Islet$/, '');

export const MAP_LABELS: MapLabel[] = [
  ...ISLANDS.flatMap((name) => {
    const l = COAST.labels.find((x) => x.name === name);
    return l ? [{ name: short(name), lat: l.lat, lon: l.lon, kind: 'island' as const }] : [];
  }),
  { name: 'Whidbey', lat: 48.29, lon: -122.64, kind: 'island' },
  { name: 'Vancouver I.', lat: 48.4, lon: -123.31, kind: 'island' },
  { name: 'Anacortes', lat: 48.493, lon: -122.625, kind: 'town' },
  { name: 'Friday Harbor', lat: 48.534, lon: -123.017, kind: 'town' },
  { name: 'Roche Harbor', lat: 48.608, lon: -123.152, kind: 'town' },
  { name: 'Eastsound', lat: 48.697, lon: -122.906, kind: 'town' },
  { name: 'HARO STRAIT', lat: 48.565, lon: -123.25, kind: 'water' },
  { name: 'ROSARIO STRAIT', lat: 48.4, lon: -122.755, kind: 'water' },
  { name: 'STRAIT OF JUAN DE FUCA', lat: 48.33, lon: -123.05, kind: 'water' },
  { name: 'BOUNDARY PASS', lat: 48.735, lon: -123.05, kind: 'water' },
];
