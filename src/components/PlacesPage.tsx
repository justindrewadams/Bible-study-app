import { useEffect, useMemo, useState } from 'react';
import { getBook } from '../data/books';
import { loadPlaces, type Place } from '../lib/geo';
import { formatOsis, loadPlaceDetails, type PlaceDetails } from '../lib/placeInfo';

interface Props {
  onOpenPlace: (place: Place) => void;
}

type Kind = 'all' | 'settlement' | 'region' | 'water' | 'mountain' | 'other';
type Testament = 'all' | 'OT' | 'NT';
type Sort = 'count' | 'az';

const PAGE = 120;
const WATER = new Set(['river', 'body of water', 'spring', 'well', 'pool', 'canal', 'ford', 'wadi']);
const MOUNTAIN = new Set(['mountain', 'mountain range', 'hill', 'mountain pass', 'cliff', 'rock', 'promontory']);

function kindOf(type: string): Kind {
  if (type === 'settlement' || type === 'district in settlement') return 'settlement';
  if (type === 'region' || type === 'people group') return 'region';
  if (WATER.has(type)) return 'water';
  if (MOUNTAIN.has(type)) return 'mountain';
  return 'other';
}

/** Every place in the Bible: search, filter, and open each one's own page. */
export default function PlacesPage({ onOpenPlace }: Props) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [details, setDetails] = useState<PlaceDetails[]>([]);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [testament, setTestament] = useState<Testament>('all');
  const [sort, setSort] = useState<Sort>('count');
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    loadPlaces().then(setPlaces);
    loadPlaceDetails().then(setDetails);
  }, []);

  useEffect(() => setLimit(PAGE), [query, kind, testament, sort]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = places.filter((p) => {
      const d = details[p.index];
      if (kind !== 'all' && kindOf(p.type) !== kind) return false;
      if (testament !== 'all') {
        if (!d?.refs.length) return false;
        if (!d.refs.some((r) => getBook(r.split('.')[0]).testament === testament)) return false;
      }
      if (!q) return true;
      return [p.name, ...(d?.alt ?? []), ...(d?.aka ?? [])].some((n) => n.toLowerCase().includes(q));
    });
    const count = (p: Place) => details[p.index]?.refs.length ?? 0;
    return out.sort((a, b) => (sort === 'az' ? a.name.localeCompare(b.name) : count(b) - count(a) || a.name.localeCompare(b.name)));
  }, [places, details, query, kind, testament, sort]);

  const filtering = query !== '' || kind !== 'all' || testament !== 'all' || sort !== 'count';

  return (
    <div className="periods-page people-page places-page">
      <section className="hero people-hero places-hero">
        <div className="hero-text">
          <h1>Places of the Bible</h1>
          <p>
            Search {places.length ? places.length.toLocaleString() : 'about 1,300'} places named in Scripture.{' '}
            <span className="hero-more">
              Each page shows where the place is today and how certain that is, its history, the people born or buried
              there, the journeys through it, and every verse that names it.
            </span>
          </p>
        </div>
      </section>

      <div className="periods-inner">
        <div className="filter-bar" role="search">
          <label className="search-box">
            <input
              type="search"
              placeholder="Search by name…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search places"
              autoFocus={!window.matchMedia('(max-width: 860px)').matches}
            />
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
              <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </label>
          <span className="filter-label">Filter</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="Kind of place">
            <option value="all">Every kind</option>
            <option value="settlement">Towns & cities</option>
            <option value="region">Regions & lands</option>
            <option value="water">Rivers, seas & springs</option>
            <option value="mountain">Mountains & hills</option>
            <option value="other">Other places</option>
          </select>
          <select value={testament} onChange={(e) => setTestament(e.target.value as Testament)} aria-label="Testament">
            <option value="all">All books</option>
            <option value="OT">Old Testament</option>
            <option value="NT">New Testament</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="count">Top named</option>
            <option value="az">A–Z</option>
          </select>
          <button
            className="clear-link"
            disabled={!filtering}
            onClick={() => {
              setQuery('');
              setKind('all');
              setTestament('all');
              setSort('count');
            }}
          >
            Clear
          </button>
        </div>

        <p className="result-count">
          {shown.length.toLocaleString()} {shown.length === 1 ? 'place' : 'places'}
        </p>

        <div className="people-grid">
          {shown.slice(0, limit).map((p) => {
            const refs = details[p.index]?.refs ?? [];
            return (
              <button key={p.index} className="person-tile place-tile" onClick={() => onOpenPlace(p)}>
                <span className="pt-name">{p.name}</span>
                <span className="pt-meta">
                  <span className="pt-type">{p.type}</span>
                  {refs.length > 0 && (
                    <>
                      {' '}
                      · {refs.length} {refs.length === 1 ? 'verse' : 'verses'} · first in {formatOsis(refs[0])}
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {shown.length > limit && (
          <button className="btn show-more" onClick={() => setLimit(limit + PAGE * 2)}>
            Show more ({(shown.length - limit).toLocaleString()} left)
          </button>
        )}

        <p className="muted small periods-foot">
          Places and their identifications from OpenBible.info (CC BY 4.0). Many ancient sites are uncertain; each page
          says how likely its location is.
        </p>
      </div>
    </div>
  );
}
