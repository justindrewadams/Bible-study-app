/** The small maps in lessons: their tiles and how close a map stop starts. */

export const TERRAIN =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}";
export const TERRAIN_CREDIT =
  "Powered by Esri &mdash; Source: USGS, Esri, TANA, DeLorme, NPS";

/** a map stop with no zoom of its own: close enough to see the place, far enough to see the land around it */
export const PLACE_ZOOM = 7;
export const PLACE_ZOOM_MIN = 3;
export const PLACE_ZOOM_MAX = 10;

/** In words, how much a zoom shows (for the lesson editor). */
export function zoomWords(z: number): string {
  if (z <= 4) return "Much of the Bible world";
  if (z <= 5) return "Several lands";
  if (z <= 6) return "A whole land";
  if (z <= 7) return "The region around it";
  if (z <= 8) return "Nearby towns";
  return "Close up";
}
