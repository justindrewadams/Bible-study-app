import { BIBLE_MAPS, type BibleMap, type LatLon, type MapPoint } from '../data/bibleMaps';
import { JOURNEYS, legPath } from './journeys';
import { loadPlaces, type Place } from './geo';

/** A route's points: its own path, or the stops (and traced waypoints) of the journey it follows. */
export function routePath(r: { path?: LatLon[]; journey?: string }): LatLon[] {
  if (r.path) return r.path;
  const j = JOURNEYS.find((x) => x.id === r.journey);
  if (!j) return [];
  const out: LatLon[] = [[j.stops[0].lat, j.stops[0].lon]];
  for (let i = 1; i < j.stops.length; i++) out.push(...legPath(j, i).slice(1));
  return out;
}

/** The middle of an outline (average of its corners: good enough for a label). */
export function middle(o: LatLon[]): LatLon {
  const n = o.length || 1;
  return [o.reduce((a, p) => a + p[0], 0) / n, o.reduce((a, p) => a + p[1], 0) / n];
}

/** Everything a map draws, for framing it when it has no set view. */
export function mapBounds(m: BibleMap): [LatLon, LatLon] | null {
  if (m.view) return m.view;
  const pts: LatLon[] = [
    ...(m.areas ?? []).flatMap((a) => a.outlines.flat()),
    ...(m.routes ?? []).flatMap(routePath),
    ...(m.points ?? []).map((p) => [p.lat, p.lon] as LatLon),
  ];
  if (!pts.length) return null;
  const lats = pts.map((p) => p[0]);
  const lons = pts.map((p) => p[1]);
  return [
    [Math.min(...lats), Math.min(...lons)],
    [Math.max(...lats), Math.max(...lons)],
  ];
}

/** The app's place for a point on a map (same name, nearest to the point), for its place card. */
export async function placeForPoint(p: MapPoint): Promise<Place | null> {
  const name = p.place ?? p.name;
  if (!name || p.kind === 'water' || p.kind === 'region') return null;
  const all = await loadPlaces();
  let best: Place | null = null;
  let bestD = Infinity;
  for (const x of all) {
    if (x.name !== name) continue;
    const d = (x.lat - p.lat) ** 2 + (x.lon - p.lon) ** 2;
    if (d < bestD) {
      best = x;
      bestD = d;
    }
  }
  // further than ~60 miles away it is a different place with the same name
  return best && bestD < 1 ? best : null;
}

/** The maps drawn on the app's map, in order (for Previous / Next). */
export const GEO_MAPS = BIBLE_MAPS.filter((m) => m.kind === 'map');
