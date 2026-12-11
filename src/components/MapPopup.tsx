import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Tooltip } from 'react-leaflet';
import type { LessonStep } from '../lib/notes';
import { PLACE_BASES, PLACE_ZOOM } from '../lib/lessonMap';
import LessonTiles from './LessonTiles';

interface Props {
  name: string;
  lat: number;
  lon: number;
  /** a region or a nation's homeland: start wider */
  wide?: boolean;
  /** a word under the name: "Settlement", "Homeland of the Edomites" */
  note?: string;
  onClose: () => void;
}

/**
 * "Show on the map" from a full page: the place on a map in a pop-up over the page, so you stay where you are
 * (the big map beside the reader would mean leaving for whatever chapter you last read).
 */
export default function MapPopup({ name, lat, lon, wide, note, onClose }: Props) {
  const [base, setBase] = useState<LessonStep['base']>(undefined);
  const [labels, setLabels] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop map-popup-backdrop" onClick={onClose}>
      <div className="modal map-popup" role="dialog" aria-label={`${name} on the map`} onClick={(e) => e.stopPropagation()}>
        <header className="map-popup-head">
          <div>
            <h2>{name}</h2>
            {note && <div className="map-popup-note">{note}</div>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close the map">
            ✕
          </button>
        </header>
        <div className="map-popup-map">
          <MapContainer center={[lat, lon]} zoom={wide ? 6 : PLACE_ZOOM} minZoom={3} maxZoom={11} scrollWheelZoom className="map-popup-inner">
            <LessonTiles base={base} labels={labels} />
            <CircleMarker
              center={[lat, lon]}
              radius={wide ? 10 : 8}
              pathOptions={{ color: '#111', weight: 2.5, fillColor: '#d32f2f', fillOpacity: 1 }}
            >
              <Tooltip permanent direction="top" offset={[0, -9]} className="ls-map-label">
                {name}
              </Tooltip>
            </CircleMarker>
          </MapContainer>
        </div>
        <div className="map-popup-tools">
          <label>
            <span className="menu-label">Map</span>
            <select value={base ?? ''} onChange={(e) => setBase((e.target.value || undefined) as LessonStep['base'])}>
              {PLACE_BASES.map((b) => (
                <option key={b.label} value={b.id ?? ''}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>
          <label className="map-popup-check">
            <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} /> Today’s place names
          </label>
        </div>
      </div>
    </div>
  );
}
