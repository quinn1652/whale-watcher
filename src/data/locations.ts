// Real places on the Anacortes -> San Juan Islands route.
// Coordinates are approximate points out on the water near each named place (the route
// snaps them to the nearest water on the chart). Verify against a NOAA chart if you want
// to place them precisely. Sightings odds are game-balance
// guesses — ask a naturalist where things are actually seen most.

import type { Species } from './whales';
import COAST from './coastline.json';

export interface Location {
  key: string;
  name: string;
  lat: number;
  lon: number;
  blurb: string;
  /** Relative odds (0..1) of finding each species here on a given trip. */
  sightings: Partial<Record<Species, number>>;
  /** Other wildlife a naturalist would point out here. */
  wildlife: string[];
  isHome?: boolean;
}

export const LOCATIONS: Location[] = [
  {
    // Island Adventures departs from Cap Sante Marina (OSM: "Cap Sante Boat Haven") — position from OSM.
    key: 'anacortes', name: 'Cap Sante Marina, Anacortes', lat: COAST.marina.lat, lon: COAST.marina.lon, isHome: true,
    blurb: 'Home port. Coffee, boarding, safety briefing.', sightings: {}, wildlife: ['harbor seals', 'great blue herons'],
  },
  {
    key: 'guemes', name: 'Guemes Channel', lat: 48.525, lon: -122.65,
    blurb: 'The way out of Anacortes toward Rosario Strait.', sightings: { biggs: 0.1 }, wildlife: ['harbor seals', 'bald eagles'],
  },
  {
    key: 'rosario', name: 'Rosario Strait', lat: 48.55, lon: -122.75,
    blurb: 'Big open water between Fidalgo and the islands.', sightings: { biggs: 0.4, humpback: 0.3, minke: 0.1 }, wildlife: ['harbor porpoise', "Dall's porpoise"],
  },
  {
    key: 'thatcher', name: 'Thatcher Pass', lat: 48.526, lon: -122.8,
    blurb: 'Narrow pass between Blakely and Decatur islands.', sightings: { biggs: 0.15 }, wildlife: ['pigeon guillemots', 'harbor seals'],
  },
  {
    key: 'cattle', name: 'Cattle Point / Whale Rocks', lat: 48.45, lon: -122.95,
    blurb: 'South tip of San Juan Island. Steller sea lions haul out on Whale Rocks.', sightings: { biggs: 0.4, minke: 0.15 }, wildlife: ['Steller sea lions', 'harbor seals', 'bald eagles'],
  },
  {
    key: 'salmonbank', name: 'Salmon Bank', lat: 48.42, lon: -122.98,
    blurb: 'Shallow bank south of San Juan Island — good feeding grounds.', sightings: { minke: 0.35, humpback: 0.3, srkw: 0.1 }, wildlife: ['rhinoceros auklets', 'common murres'],
  },
  {
    key: 'limekiln', name: 'Lime Kiln Point (Haro Strait)', lat: 48.516, lon: -123.152,
    blurb: "West side of San Juan Island — the classic Southern Resident spot ('Whale Watch Park').", sightings: { srkw: 0.3, biggs: 0.3, humpback: 0.2 }, wildlife: ["Dall's porpoise", 'harbor seals'],
  },
  {
    key: 'turnpoint', name: 'Turn Point, Stuart Island', lat: 48.689, lon: -123.237,
    blurb: 'Where Haro Strait meets Boundary Pass. Canada is right there.', sightings: { srkw: 0.2, biggs: 0.3, humpback: 0.25 }, wildlife: ['Steller sea lions'],
  },
  {
    key: 'smith', name: 'Smith & Minor Islands', lat: 48.32, lon: -122.84,
    blurb: 'Out in the eastern Strait of Juan de Fuca. Seabird and pinniped central.', sightings: { humpback: 0.4, biggs: 0.3, gray: 0.05 }, wildlife: ['tufted puffins', 'northern elephant seals', 'harbor seals'],
  },
];
