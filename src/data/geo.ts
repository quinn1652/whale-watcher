// Trip route on the real chart (see src/map/chart.ts).

import { LOCATIONS, type Location } from './locations';
import { KM_PER_PX, fromChart, toChart, waterPath, type Pt } from '../map/chart';

/**
 * The captain's planned stops for a trip (location keys). The boat travels between them
 * along water-only paths (no shortcuts over Lopez Island!).
 * TODO: let reports from other boats / sightings networks change the plan mid-trip.
 */
export const DEFAULT_ROUTE = ['anacortes', 'guemes', 'rosario', 'thatcher', 'cattle', 'limekiln', 'salmonbank', 'smith', 'anacortes'];

export const getLocation = (key: string) => LOCATIONS.find((l) => l.key === key)!;

export interface RoutePath {
  stops: Location[];
  /** Polyline in chart px, starting at the first stop and ending at the last. */
  pts: Pt[];
  /** Cumulative distance (km) at each polyline point. */
  cum: number[];
  /** Cumulative distance (km) at each stop. */
  stopKm: number[];
  totalKm: number;
}

const cache = new Map<string, RoutePath>();

/** Water-only path through the given stops (computed once per route, then cached). */
export function routePath(route: string[]): RoutePath {
  const key = route.join('>');
  const hit = cache.get(key);
  if (hit) return hit;
  const stops = route.map(getLocation);
  const pts: Pt[] = [];
  const stopIdx: number[] = [0];
  for (let i = 0; i < stops.length - 1; i++) {
    const leg = waterPath(toChart(stops[i].lat, stops[i].lon), toChart(stops[i + 1].lat, stops[i + 1].lon));
    pts.push(...(i === 0 ? leg : leg.slice(1)));
    stopIdx.push(pts.length - 1);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) * KM_PER_PX);
  const path: RoutePath = { stops, pts, cum, stopKm: stopIdx.map((i) => cum[i]), totalKm: cum.at(-1) ?? 0 };
  cache.set(key, path);
  return path;
}

/** Where the boat is along the route at a given fraction (0..1) of the trip. */
export function routePosition(route: string[], fraction: number) {
  const path = routePath(route);
  const d = Math.min(Math.max(fraction, 0), 1) * path.totalKm;
  let i = 1;
  while (i < path.pts.length - 1 && path.cum[i] < d) i++;
  const a = path.pts[i - 1], b = path.pts[i] ?? a;
  const segKm = path.cum[i] - path.cum[i - 1] || 1e-9;
  const t = Math.min(Math.max((d - path.cum[i - 1]) / segKm, 0), 1);
  const chart = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };

  let leg = 0;
  while (leg < path.stops.length - 2 && path.stopKm[leg + 1] < d) leg++;
  const legT = (d - path.stopKm[leg]) / (path.stopKm[leg + 1] - path.stopKm[leg] || 1e-9);
  return {
    ...fromChart(chart),
    /** Position in chart pixels. */
    chart,
    /** Direction of travel, radians (0 = east, screen-y down). */
    heading: Math.atan2(b.y - a.y, b.x - a.x),
    /** Nearest named stop — used for sighting odds & the HUD. */
    near: legT < 0.5 ? path.stops[leg] : path.stops[leg + 1],
  };
}
