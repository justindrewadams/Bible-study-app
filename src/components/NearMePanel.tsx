/**
 * Near me: the Bible places closest to where you are, nearest first, with how far and which way.
 * Your location is used on this device only (lib/location.ts). The map shows you and the nearest places;
 * tap one to open its card.
 */
import { useEffect, useState } from 'react';
import { loadPlaces, type Place } from '../lib/geo';
import { loadPlaceDetails } from '../lib/placeInfo';
import { formatDistance, milesBetween } from '../lib/distance';
import { whereAmI, type Here } from '../lib/location';

/** kinds of place that make sense to visit (not whole regions or peoples) */
const SKIP = new Set(['region', 'people group', 'special']);
const COUNT = 12;
/** farther than this from Jerusalem, you're outside the lands of the Bible: the map shows the places, not you */
export const FAR_MILES = 1500;
const JERUSALEM = { lat: 31.778, lon: 35.235 };

export interface Nearby {
  place: Place;
  miles: number;
  dir: string;
  modern?: string;
}

const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
/** which way a place lies from you, in words */
function direction(from: Here, to: Here) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(rad(to.lon - from.lon)) * Math.cos(rad(to.lat));
  const x = Math.cos(rad(from.lat)) * Math.sin(rad(to.lat)) - Math.sin(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.cos(rad(to.lon - from.lon));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return DIRS[Math.round(deg / 45) % 8];
}

export async function placesNear(here: Here): Promise<Nearby[]> {
  const [places, details] = await Promise.all([loadPlaces(), loadPlaceDetails().catch(() => [])]);
  const refs = (p: Place) => details[p.index]?.refs?.length ?? 0;
  // Many places share one point (Jerusalem's gates, halls and other names all sit on the city): keep the one
  // the Bible names most, so the list isn't twelve gates of one city.
  const best = new Map<string, Place>();
  for (const p of places) {
    if (SKIP.has(p.type)) continue;
    const key = `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
    const had = best.get(key);
    if (!had || refs(p) > refs(had)) best.set(key, p);
  }
  return [...best.values()]
    .map((place) => ({ place, miles: milesBetween(here, place) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, COUNT)
    .map((n) => ({
      ...n,
      dir: direction(here, n.place),
      modern: details[n.place.index]?.modern?.[0]?.[0],
    }));
}

interface Props {
  onFound: (here: Here, near: Nearby[]) => void;
  onOpenPlace: (p: Place) => void;
  onClose: () => void;
}

export default function NearMePanel({ onFound, onOpenPlace, onClose }: Props) {
  const [state, setState] = useState<{ s: 'finding' } | { s: 'error'; msg: string } | { s: 'found'; here: Here; near: Nearby[] }>({ s: 'finding' });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ s: 'finding' });
    whereAmI()
      .then(async (here) => {
        const near = await placesNear(here);
        if (!live) return;
        setState({ s: 'found', here, near });
        onFound(here, near);
      })
      .catch((e: Error) => live && setState({ s: 'error', msg: e.message || 'Your location couldn’t be found.' }));
    return () => {
      live = false;
    };
  }, [tries]); // eslint-disable-line react-hooks/exhaustive-deps

  const far = state.s === 'found' && milesBetween(state.here, JERUSALEM) > FAR_MILES;
  return (
    <div className="distance-panel near-panel" role="region" aria-label="Bible places near me">
      <div className="dp-head">
        <span className="dp-title">Near me</span>
        <button className="icon-btn" onClick={onClose} aria-label="Close near me">
          ✕
        </button>
      </div>
      {state.s === 'finding' && <div className="near-hint muted">Finding where you are…</div>}
      {state.s === 'error' && (
        <div className="near-hint">
          <p className="near-msg">{state.msg}</p>
          <button className="btn" onClick={() => setTries(tries + 1)}>
            Try again
          </button>
        </div>
      )}
      {state.s === 'found' && (
        <>
          <p className="near-intro small">
            {far
              ? `You’re about ${formatDistance(milesBetween(state.here, JERUSALEM)).miles} from Jerusalem. The nearest places named in the Bible:`
              : 'Places named in the Bible, nearest first:'}
          </p>
          <ol className="near-list">
            {state.near.map((n) => (
              <li key={n.place.index}>
                <button className="near-row" onClick={() => onOpenPlace(n.place)}>
                  <span className="near-name">{n.place.name}</span>
                  {n.modern && n.modern !== n.place.name && <span className="near-modern"> · today {n.modern}</span>}
                  <span className="near-dist">
                    {n.miles < 0.3 ? 'right here' : `${formatDistance(n.miles).miles} ${n.dir}`}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="dp-note">Straight-line distances. Your location stays on this device and isn’t saved.</p>
        </>
      )}
    </div>
  );
}
