import { TileLayer } from 'react-leaflet';
import type { LessonStep } from '../lib/notes';
import { BASE_LAYERS, MODERN_LAYERS } from './MapView';

/** A lesson's small map: the kind of map chosen for the step (the big map's own), and today's place names if asked. */
export default function LessonTiles({ base, labels }: Pick<LessonStep, 'base' | 'labels'>) {
  const b = BASE_LAYERS[base ?? 'terrain'];
  const names = MODERN_LAYERS.labels;
  return (
    <>
      <TileLayer key={base ?? 'terrain'} url={b.url} maxNativeZoom={b.maxNativeZoom} maxZoom={11} className={b.className} attribution={b.attribution} />
      {labels && <TileLayer url={names.url} maxNativeZoom={names.maxNativeZoom} maxZoom={11} opacity={0.9} attribution={names.attribution} />}
    </>
  );
}
