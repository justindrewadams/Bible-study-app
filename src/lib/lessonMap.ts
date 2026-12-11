/** The small maps in lessons: their tiles and how close a map stop starts. */

export const TERRAIN = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}';
export const TERRAIN_CREDIT = 'Powered by Esri &mdash; Source: USGS, Esri, TANA, DeLorme, NPS';

/** a map stop with no zoom of its own: close enough to see the place, far enough to see the land around it */
export const PLACE_ZOOM = 7;
export const PLACE_ZOOM_MIN = 3;
export const PLACE_ZOOM_MAX = 10;

/** In words, how much a zoom shows (for the lesson editor). */
export function zoomWords(z: number): string {
  if (z <= 3) return 'A very wide view';
  if (z <= 4) return 'Much of the Bible world';
  if (z <= 5) return 'Several lands';
  if (z <= 6) return 'A whole land';
  if (z <= 7) return 'The region around it';
  if (z <= 8) return 'Nearby towns';
  if (z <= 9) return 'Close up';
  return 'Very close up';
}

/** The kinds of map a map stop can use (the same as the big map's), terrain first. */
export const PLACE_BASES = [
  { id: undefined, label: 'Ancient terrain' },
  { id: 'physical', label: 'Physical relief' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'roman', label: 'Roman Empire (roads & ancient names)' },
] as const;
