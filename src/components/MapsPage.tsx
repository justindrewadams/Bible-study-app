import { useEffect, useMemo, useRef, useState } from 'react';
import { BIBLE_MAPS, MAP_SECTIONS, bibleMapById, type BibleMap, type LatLon, type MapLink } from '../data/bibleMaps';
import { mapBounds, routePath } from '../lib/bibleMaps';
import { formatOsis } from '../lib/placeInfo';
import { SpotInfo } from './JerusalemPage';
import { PLAN_NAMES } from '../data/mapPlans';
import { PLAN_DRAWINGS, PLAN_SPOTS } from './MapPlans';
import ShareButton from './ShareButton';

interface Props {
  /** a plan to show (from #maps/<id>) */
  focusId: string | null;
  /** opens a map on the big map, with a place on it picked (one found by the search) */
  onShowMap: (id: string, focus?: string) => void;
  onOpenPlan: (id: string | null) => void;
  onLink: (l: MapLink) => void;
  onRead: (book: string, chapter: number, verse: number) => void;
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

interface Hit {
  m: BibleMap;
  /** places, lands and routes on the map whose names match */
  names: string[];
}

/** Maps whose title, era or description matches, or that show a matching place, land or route. */
function searchMaps(q: string): Hit[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const all = (t: string) => words.every((w) => fold(t).includes(w));
  const hits: Hit[] = [];
  for (const m of BIBLE_MAPS) {
    const names = [
      ...(m.points ?? []).map((p) => p.name),
      ...(m.areas ?? []).map((a) => a.name),
      ...(m.routes ?? []).map((r) => r.name),
      ...(PLAN_NAMES[m.id] ?? []),
    ];
    const matched = [...new Set(names.filter(all))];
    if (matched.length || all(`${m.title} ${m.era} ${m.summary}`)) hits.push({ m, names: matched });
  }
  // a map named for it first, then maps that show it, then those that only mention it
  const rank = (h: Hit) => (all(h.m.title) ? 0 : h.names.length ? 1 : 2);
  return hits.sort((a, b) => rank(a) - rank(b));
}

/** A small drawing of a map for its card: the lands, routes and places, without tiles. */
function Thumb({ m }: { m: BibleMap }) {
  const W = 160;
  const H = 110;
  if (m.kind !== 'map') {
    const Plan = PLAN_DRAWINGS[m.id];
    if (Plan) return <div className="bm-thumb plan" aria-hidden="true"><Plan sel={null} onPick={() => {}} /></div>;
    return (
      <div className="bm-thumb plan" aria-hidden="true">
        <svg viewBox={`0 0 ${W} ${H}`}>
          <path className="th-wall" d="M44 30 L 110 26 L 116 84 L 60 90 L 40 60 Z" />
          <rect className="th-temple" x="88" y="34" width="22" height="30" />
          <path className="th-valley" d="M128 8 C 126 50 122 80 110 104" />
        </svg>
      </div>
    );
  }
  const b = mapBounds(m);
  if (!b) return <div className="bm-thumb" />;
  const [[s, w], [n, e]] = b;
  const k = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const spanX = (e - w) * k;
  const spanY = n - s;
  const scale = Math.min(W / spanX, H / spanY);
  const ox = (W - spanX * scale) / 2;
  const oy = (H - spanY * scale) / 2;
  const xy = ([lat, lon]: LatLon) => `${(ox + (lon - w) * k * scale).toFixed(1)},${(oy + (n - lat) * scale).toFixed(1)}`;
  return (
    <div className={`bm-thumb${m.base === 'roman' ? ' roman' : ''}`} aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`}>
        {(m.areas ?? []).map((a) =>
          a.outlines.map((o, i) => (
            <polygon key={`${a.name}${i}`} points={o.map(xy).join(' ')} fill={a.color} fillOpacity={a.faint ? 0.2 : 0.55} stroke={a.color} strokeWidth={0.8} />
          )),
        )}
        {(m.routes ?? []).map((r) => (
          <polyline key={r.name} points={routePath(r).map(xy).join(' ')} fill="none" stroke={r.color} strokeWidth={1.8} strokeDasharray={r.dashed ? '3 2' : undefined} />
        ))}
        {(m.points ?? [])
          .filter((p) => p.kind !== 'water')
          .map((p) => {
            const [x, y] = xy([p.lat, p.lon]).split(',').map(Number);
            return p.kind === 'region' ? (
              <rect key={p.name} x={x - 2.5} y={y - 2.5} width={5} height={5} className="th-region" />
            ) : (
              <rect key={p.name} x={x - 1.6} y={y - 1.6} width={3.2} height={3.2} className={`th-pt${p.kind === 'capital' ? ' cap' : ''}`} />
            );
          })}
      </svg>
    </div>
  );
}

function Card({ m, names, onOpen }: { m: BibleMap; names?: string[]; onOpen: (m: BibleMap, focus?: string) => void }) {
  const shown = names?.slice(0, 3) ?? [];
  return (
    <button className="bm-card" onClick={() => onOpen(m, m.kind === 'map' ? names?.[0] : undefined)}>
      <Thumb m={m} />
      <span className="bm-card-text">
        <span className="bm-card-title">{m.title}</span>
        <span className="bm-card-era">{m.era}</span>
        {shown.length > 0 && (
          <span className="bm-card-shows">
            Shows {shown.join(', ')}
            {names!.length > shown.length ? ` and ${names!.length - shown.length} more` : ''}
          </span>
        )}
        <span className="bm-card-go">
          {m.kind === 'map' ? 'Show on the map ›' : m.kind === 'plan' ? 'Open the plan ›' : 'Open the page ›'}
        </span>
      </span>
    </button>
  );
}

function PlanView({ m, onRead, onLink, onBack }: { m: BibleMap; onRead: Props['onRead']; onLink: Props['onLink']; onBack: () => void }) {
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => setSel(null), [m.id]);
  const Plan = PLAN_DRAWINGS[m.id];
  const spots = PLAN_SPOTS[m.id] ?? [];
  const read = (ref: string) => {
    const [bk, c, v] = ref.split('.');
    onRead(bk, Number(c), Number(v));
  };
  return (
    <section className="jsection bm-plan-view" id={`map-${m.id}`}>
      <button className="link small bm-back" onClick={onBack}>
        ‹ All maps
      </button>
      <div className="bm-plan-head">
        <div>
          <h2>{m.title}</h2>
          <div className="muted small">{m.era}</div>
        </div>
        <ShareButton target={{ k: 'map', id: m.id, title: m.title }} />
      </div>
      <p className="bm-plan-summary">{m.summary}</p>
      {Plan && (
        <div className="jgrid">
          <Plan sel={sel} onPick={setSel} />
          <SpotInfo spot={spots.find((s) => s.id === sel)} onRead={onRead} />
        </div>
      )}
      <div className="bm-refs page">
        {m.refs.map((r) => (
          <button key={r.ref} className="bm-ref" onClick={() => read(r.ref)}>
            <span>{r.t}</span> <span className="pc-ref">{formatOsis(r.ref)}</span>
          </button>
        ))}
      </div>
      {m.links && (
        <div className="bm-links">
          {m.links.map((l) => (
            <button key={`${l.k}-${l.id}`} className="link small" onClick={() => onLink(l)}>
              {l.label} →
            </button>
          ))}
        </div>
      )}
      <p className="muted small">Drawn for this app and simplified, from the measurements in Scripture; north is at the top.</p>
    </section>
  );
}

/** "Bible Maps" (#maps): maps like those at the back of a Bible, shown on the app's map, and plans. */
export default function MapsPage({ focusId, onShowMap, onOpenPlan, onLink, onRead }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const plan = bibleMapById(focusId);
  const showPlan = plan && plan.kind === 'plan' ? plan : null;

  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [focusId]);

  const [query, setQuery] = useState('');
  const hits = useMemo(() => searchMaps(query), [query]);
  const searching = query.trim().length > 0;

  const open = (m: BibleMap, focus?: string) => {
    if (m.kind === 'map') onShowMap(m.id, focus);
    else if (m.kind === 'plan') onOpenPlan(m.id);
    else if (m.links?.[0]) onLink(m.links[0]);
  };

  return (
    <div className="periods-page maps-page" ref={ref}>
      {!showPlan && (
        <section className="hero people-hero maps-hero">
          <div className="hero-text">
            <h1>Bible Maps</h1>
            <p>
              The maps from the back of a Bible, on the app’s own map: tap one to open it beside your reading.{' '}
              <span className="hero-more">
                Borders are drawn for this app and approximate; the ancient world rarely had fixed lines.
              </span>
            </p>
          </div>
        </section>
      )}
      <div className="periods-inner">
        {showPlan ? (
          <PlanView m={showPlan} onRead={onRead} onLink={onLink} onBack={() => onOpenPlan(null)} />
        ) : (
          <>
            <div className="filter-bar bm-search" role="search">
              <label className="search-box">
                <input
                  type="search"
                  placeholder="Search maps or a place…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search the maps"
                />
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                  <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
                  <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </label>
              <button className="clear-link" disabled={!searching} onClick={() => setQuery('')}>
                Clear
              </button>
            </div>
            {searching ? (
              <section className="jsection">
                <p className="result-count">
                  {hits.length ? `${hits.length} ${hits.length === 1 ? 'map' : 'maps'}` : 'No map shows that. Try another name or spelling.'}
                </p>
                <ul className="bm-grid">
                  {hits.map((h) => (
                    <li key={h.m.id}>
                      <Card m={h.m} names={h.names} onOpen={open} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              MAP_SECTIONS.map((sec) => (
                <section key={sec.id} className="jsection">
                  <h2>{sec.title}</h2>
                  <ul className="bm-grid">
                    {BIBLE_MAPS.filter((m) => m.section === sec.id).map((m) => (
                      <li key={m.id}>
                        <Card m={m} onOpen={open} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </>
        )}
        {!showPlan && (
          <p className="muted small periods-foot">
            {BIBLE_MAPS.length} maps and plans. Outlines, plans and descriptions were made for this app. Some routes and
            sites are debated; the map says so where it matters.
          </p>
        )}
      </div>
    </div>
  );
}
