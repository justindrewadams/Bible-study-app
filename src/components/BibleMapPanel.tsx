import { useEffect, useState } from 'react';
import type { BibleMap, MapLink } from '../data/bibleMaps';
import { GEO_MAPS, placeForPoint } from '../lib/bibleMaps';
import type { Place } from '../lib/geo';
import { formatOsis } from '../lib/placeInfo';
import ShareButton from './ShareButton';

interface Props {
  map: BibleMap;
  focus: string | null;
  onFocus: (name: string | null) => void;
  onRead: (ref: string) => void;
  onLink: (l: MapLink) => void;
  onPlace: (p: Place) => void;
  onOpenMap: (id: string) => void;
  onAll: () => void;
  onClose: () => void;
}

/** Going up from the coast to Jerusalem and down to the Dead Sea: a west–east cut through the land. */
function Profile() {
  // [miles from the coast, feet above sea level, name]
  const pts: [number, number, string][] = [
    [0, 0, 'Coast'],
    [14, 300, ''],
    [24, 1000, 'Shephelah'],
    [33, 2500, 'Jerusalem'],
    [38, 2680, ''],
    [46, 300, ''],
    [52, -1300, 'Dead Sea'],
    [57, -1300, ''],
    [62, 2000, ''],
    [68, 2700, 'Moab'],
  ];
  const W = 300;
  const H = 96;
  const x = (mi: number) => 6 + (mi / 70) * (W - 12);
  const y = (ft: number) => 10 + ((3000 - ft) / 4500) * (H - 26);
  const line = pts.map(([mi, ft], i) => `${i ? 'L' : 'M'}${x(mi).toFixed(1)} ${y(ft).toFixed(1)}`).join(' ');
  return (
    <figure className="bm-profile">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="A cross-section from the coast through Jerusalem to the Dead Sea and Moab">
        <path className="bm-prof-land" d={`${line} L${x(70)} ${H} L${x(0)} ${H} Z`} />
        <line className="bm-prof-sea" x1={x(0)} x2={x(70)} y1={y(0)} y2={y(0)} />
        <path className="bm-prof-water" d={`M${x(51)} ${y(-1300)} L${x(58)} ${y(-1300)}`} />
        {pts
          .filter((p) => p[2])
          .map(([mi, ft, name]) => (
            <text key={name} x={x(mi)} y={ft < 0 ? y(ft) + 11 : y(ft) - 4} textAnchor={mi === 0 ? 'start' : mi >= 68 ? 'end' : 'middle'}>
              {name}
            </text>
          ))}
        <text x={x(70) - 2} y={y(0) - 3} textAnchor="end" className="bm-prof-note">
          sea level
        </text>
      </svg>
      <figcaption>West to east, about 70 miles (heights exaggerated)</figcaption>
    </figure>
  );
}

/** The card over the map while a Bible map is shown: what it shows, its key, verses and related journeys. */
export default function BibleMapPanel({ map: m, focus, onFocus, onRead, onLink, onPlace, onOpenMap, onAll, onClose }: Props) {
  const [more, setMore] = useState(false);
  /** verses, links and notes, folded away so the map has room */
  const [details, setDetails] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const at = GEO_MAPS.findIndex((x) => x.id === m.id);
  const prev = at > 0 ? GEO_MAPS[at - 1] : null;
  const next = at >= 0 && at < GEO_MAPS.length - 1 ? GEO_MAPS[at + 1] : null;

  const area = focus ? m.areas?.find((a) => a.name === focus) : undefined;
  const route = focus ? m.routes?.find((r) => r.name === focus) : undefined;
  const point = focus ? m.points?.find((p) => p.name === focus) : undefined;
  const picked = area ?? route ?? point;

  useEffect(() => {
    setMore(false);
    setDetails(false);
  }, [m.id]);
  useEffect(() => {
    setPlace(null);
    if (!point) return;
    let live = true;
    placeForPoint(point).then((p) => live && setPlace(p));
    return () => {
      live = false;
    };
  }, [point]);

  const key = [
    ...(m.areas ?? []).map((a) => ({ name: a.name, color: a.color, kind: 'area' as const, faint: a.faint })),
    ...(m.routes ?? []).map((r) => ({ name: r.name, color: r.color, kind: 'route' as const, faint: r.dashed })),
  ];

  return (
    <div className="journey-panel bible-map-panel" role="region" aria-label={m.title}>
      <div className="jp-head">
        <div>
          <div className="bm-kicker">Bible map</div>
          <div className="jp-title">{m.title}</div>
          <div className="jp-era">{m.era}</div>
        </div>
        <span className="panel-tools">
          <ShareButton target={{ k: 'map', id: m.id, title: m.title }} label={false} />
          <button className="icon-btn" onClick={onClose} aria-label="Close the map">
            ✕
          </button>
        </span>
      </div>

      <div className="bm-body">
        {picked ? (
          <div className="bm-picked">
            <div className="bm-picked-name">{picked.name}</div>
            {picked.note && <p>{picked.note}</p>}
            <div className="bm-picked-links">
              {'ref' in picked && picked.ref && (
                <button className="link small" onClick={() => onRead(picked.ref!)}>
                  Read {formatOsis(picked.ref)} →
                </button>
              )}
              {place && (
                <button className="link small" onClick={() => onPlace(place)}>
                  About {place.name} →
                </button>
              )}
              <button className="link small muted" onClick={() => onFocus(null)}>
                Back to the map
              </button>
            </div>
          </div>
        ) : (
          <p className={`bm-summary${more || details ? ' open' : ''}`}>
            {m.summary}{' '}
            {!more && !details && (
              <button
                className="link small bm-more"
                onClick={() => {
                  setMore(true);
                  setDetails(true);
                }}
              >
                More
              </button>
            )}
          </p>
        )}

        {key.length > 0 && (
          <ul className="bm-key" aria-label="Key">
            {key.map((k) => (
              <li key={k.name}>
                <button className={focus === k.name ? 'on' : ''} onClick={() => onFocus(focus === k.name ? null : k.name)} aria-pressed={focus === k.name}>
                  <i className={`bm-sw ${k.kind}${k.faint ? ' faint' : ''}`} style={{ '--c': k.color } as React.CSSProperties} />
                  {k.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        <button className={`link small bm-details-btn${details ? ' open' : ''}`} onClick={() => setDetails(!details)} aria-expanded={details}>
          {details ? 'Hide the verses and links' : `Key verses${m.links?.length ? ', journeys' : ''} and more ›`}
        </button>
        {!picked && m.id === 'modern' && <p className="bm-hint muted small">Tap a name to see which country it is in today.</p>}
        {details && (
          <div className="bm-details">
            {m.extra === 'profile' && <Profile />}
            {m.caution && <p className="bm-caution small">{m.caution}</p>}

            {m.refs.length > 0 && (
              <div className="bm-refs">
                {m.refs.map((r) => (
                  <button key={r.ref} className="bm-ref" onClick={() => onRead(r.ref)} title={r.t}>
                    <span>{r.t}</span> <span className="pc-ref">{formatOsis(r.ref)}</span>
                  </button>
                ))}
              </div>
            )}

            {m.links && m.links.length > 0 && (
              <div className="bm-links">
                {m.links.map((l) => (
                  <button key={`${l.k}-${l.id}`} className="link small" onClick={() => onLink(l)}>
                    {l.label} →
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bm-nav">
        <button className="btn" disabled={!prev} onClick={() => prev && onOpenMap(prev.id)} title={prev?.title} aria-label={prev ? `Previous map: ${prev.title}` : 'Previous map'}>
          ‹<span className="jp-label"> Prev</span>
        </button>
        <button className="btn" onClick={onAll}>
          All maps
        </button>
        <button className="btn" disabled={!next} onClick={() => next && onOpenMap(next.id)} title={next?.title} aria-label={next ? `Next map: ${next.title}` : 'Next map'}>
          <span className="jp-label">Next </span>›
        </button>
        <span className="jp-count">
          {at + 1}/{GEO_MAPS.length}
        </span>
      </div>
    </div>
  );
}
