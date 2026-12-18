// Geography helpers for the HUD minimap and route.

import { LOCATIONS, MAP_BOUNDS, type Location } from './locations';

const KM_PER_DEG_LAT = 111;
const KM_PER_DEG_LON = 111 * Math.cos((48.5 * Math.PI) / 180);

export interface Box { x: number; y: number; w: number; h: number }

/** Project lat/lon into a screen box, preserving real proportions (no stretching). */
export function makeProjection(box: Box) {
  const kmW = (MAP_BOUNDS.lonMax - MAP_BOUNDS.lonMin) * KM_PER_DEG_LON;
  const kmH = (MAP_BOUNDS.latMax - MAP_BOUNDS.latMin) * KM_PER_DEG_LAT;
  const pxPerKm = Math.min(box.w / kmW, box.h / kmH);
  const ox = box.x + (box.w - kmW * pxPerKm) / 2;
  const oy = box.y + (box.h - kmH * pxPerKm) / 2;
  return {
    pxPerKm,
    project: (lat: number, lon: number) => ({
      x: ox + (lon - MAP_BOUNDS.lonMin) * KM_PER_DEG_LON * pxPerKm,
      y: oy + (MAP_BOUNDS.latMax - lat) * KM_PER_DEG_LAT * pxPerKm,
    }),
  };
}

export function distanceKm(a: Location, b: Location) {
  return Math.hypot((a.lon - b.lon) * KM_PER_DEG_LON, (a.lat - b.lat) * KM_PER_DEG_LAT);
}

// PLACEHOLDER islands: rotated ellipses at roughly the right spots.
// TODO: replace with real coastline polygons (traced from a NOAA chart or
// OpenStreetMap — OSM requires attribution) or a hand-pixeled map image.
// [name, lat, lon, radiusX km, radiusY km, rotation deg]
export const ISLANDS: [string, number, number, number, number, number][] = [
  ['San Juan I.', 48.53, -123.06, 5.5, 11.5, -40],
  ['Orcas I.', 48.65, -122.9, 10, 6, 0],
  ['Lopez I.', 48.48, -122.88, 5, 9, 10],
  ['Fidalgo I.', 48.45, -122.66, 5, 8, 0],
  ['Guemes I.', 48.565, -122.62, 3.5, 2, 0],
  ['Cypress I.', 48.58, -122.7, 2, 3, 0],
  ['Blakely I.', 48.56, -122.81, 2.5, 2, 0],
  ['Decatur I.', 48.505, -122.815, 2, 1.6, 0],
  ['Stuart I.', 48.68, -123.18, 3, 1.5, 0],
  ['Whidbey I.', 48.25, -122.6, 6, 16, 0],
  ['Smith I.', 48.32, -122.835, 0.8, 0.5, 0],
];

export function ellipsePoints(cx: number, cy: number, rx: number, ry: number, rotDeg: number) {
  const r = (rotDeg * Math.PI) / 180;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const x = Math.cos(t) * rx;
    const y = Math.sin(t) * ry;
    pts.push({ x: cx + x * Math.cos(r) - y * Math.sin(r), y: cy + x * Math.sin(r) + y * Math.cos(r) });
  }
  return pts;
}

/**
 * The captain's planned route for a trip (location keys). Straight lines between
 * waypoints — TODO: realistic routing around islands, and let reports from other
 * boats / sightings networks change the plan mid-trip.
 */
export const DEFAULT_ROUTE = ['anacortes', 'guemes', 'rosario', 'thatcher', 'cattle', 'limekiln', 'salmonbank', 'smith', 'anacortes'];

/** Where the boat is along the route at a given fraction (0..1) of the trip. */
export function routePosition(route: string[], fraction: number) {
  const locs = route.map((k) => LOCATIONS.find((l) => l.key === k)!);
  const legs = locs.slice(1).map((l, i) => distanceKm(locs[i], l));
  const total = legs.reduce((a, b) => a + b, 0);
  let d = Math.min(Math.max(fraction, 0), 1) * total;
  for (let i = 0; i < legs.length; i++) {
    if (d <= legs[i] || i === legs.length - 1) {
      const t = legs[i] ? Math.min(d / legs[i], 1) : 0;
      const a = locs[i], b = locs[i + 1];
      return {
        lat: a.lat + (b.lat - a.lat) * t,
        lon: a.lon + (b.lon - a.lon) * t,
        /** Nearest named location — used for sighting odds & the HUD. */
        near: t < 0.5 ? a : b,
      };
    }
    d -= legs[i];
  }
  return { lat: locs[0].lat, lon: locs[0].lon, near: locs[0] };
}
