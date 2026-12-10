import { Fragment, useEffect, useMemo } from 'react';
import L from 'leaflet';
import { Marker, Polygon, Polyline, useMap } from 'react-leaflet';
import type { BibleMap, LatLon, MapPoint } from '../data/bibleMaps';
import { mapBounds, middle, routePath } from '../lib/bibleMaps';
import { mercatorAngle } from '../lib/journeys';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function pointIcon(p: MapPoint, on: boolean) {
  const kind = p.kind ?? 'city';
  const nameOnly = kind === 'water' || kind === 'region';
  return L.divIcon({
    className: `bm-pt bm-${kind} bm-${p.side ?? 'right'}${p.num ? ' bm-numbered' : ''}${on ? ' on' : ''}`,
    iconSize: nameOnly ? [0, 0] : p.num ? [22, 22] : [12, 12],
    iconAnchor: nameOnly ? [0, 0] : p.num ? [11, 11] : [6, 6],
    // data-p: which names win when two would overlap (see declutter)
    html: `${nameOnly ? '' : p.num ? `<b>${p.num}</b>` : '<i></i>'}<span data-p="${on ? 9 : kind === 'capital' ? 5 : nameOnly ? 1 : 3}">${esc(p.name)}</span>`,
  });
}

function areaLabel(name: string, color: string, on: boolean, faint?: boolean) {
  return L.divIcon({
    className: `bm-area-label${on ? ' on' : ''}${faint ? ' faint' : ''}`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<span data-p="${on ? 9 : faint ? 2 : 4}" style="--c:${color}">${esc(name)}</span>`,
  });
}

function arrowHead(angle: number, color: string) {
  return L.divIcon({
    className: 'arrow-icon',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<svg width="18" height="18" viewBox="0 0 18 18" style="transform:rotate(${-angle}deg)"><path d="M3 3 L16 9 L3 15 L6 9 Z" fill="${color}" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  });
}

/**
 * Leave room for the map's panel: along the bottom or down the left, whichever lets the map come in closer
 * (on phones the panel spans the width, so that is the bottom).
 */
function panelPadding(map: L.Map, bounds: L.LatLngBounds): { paddingTopLeft: L.PointTuple; paddingBottomRight: L.PointTuple } {
  const box = map.getContainer().getBoundingClientRect();
  const panel = document.querySelector('.bible-map-panel')?.getBoundingClientRect();
  if (!panel || !panel.width || !box.width) return { paddingTopLeft: [20, 50], paddingBottomRight: [20, 20] };
  const fromBottom = Math.min(Math.max(0, box.bottom - panel.top) + 10, box.height * 0.7);
  const fromLeft = Math.min(Math.max(0, panel.right - box.left) + 10, box.width * 0.7);
  const bottom = { paddingTopLeft: [20, 50] as L.PointTuple, paddingBottomRight: [20, fromBottom] as L.PointTuple };
  const left = { paddingTopLeft: [fromLeft, 50] as L.PointTuple, paddingBottomRight: [20, 20] as L.PointTuple };
  const z = (o: typeof bottom) => map.getBoundsZoom(bounds, false, L.point(o.paddingTopLeft).add(o.paddingBottomRight));
  return z(left) > z(bottom) ? left : bottom;
}

/**
 * Hides names that would overlap a more important one (the picked name first, then capitals, lands, towns, and
 * sea and region names last). Towns keep their dot; tap it, or zoom in, to see the name.
 */
function declutter(container: HTMLElement) {
  const spans = [...container.querySelectorAll<HTMLElement>('.bm-pt span, .bm-area-label span')];
  for (const el of spans) el.classList.remove('bm-hide');
  const box = container.getBoundingClientRect();
  const items = spans
    .map((el, i) => ({ el, i, p: Number(el.dataset.p ?? 0), r: el.getBoundingClientRect() }))
    .sort((a, b) => b.p - a.p || a.i - b.i);
  const kept: DOMRect[] = [];
  const hit = (a: DOMRect, b: DOMRect) => a.left < b.right + 2 && a.right + 2 > b.left && a.top < b.bottom + 1 && a.bottom + 1 > b.top;
  for (const it of items) {
    const off = it.r.right < box.left || it.r.left > box.right || it.r.bottom < box.top || it.r.top > box.bottom;
    if (!off && it.p < 9 && kept.some((k) => hit(k, it.r))) it.el.classList.add('bm-hide');
    else kept.push(it.r);
  }
}

interface Props {
  map: BibleMap;
  /** the name of the land, route or place picked in the key (or on the map) */
  focus: string | null;
  onPick: (name: string) => void;
}

/** A Bible map drawn over the app's map: shaded lands, routes with arrows, and named places. */
export default function BibleMapLayer({ map: m, focus, onPick }: Props) {
  const map = useMap();
  const routes = useMemo(() => (m.routes ?? []).map((r) => ({ ...r, pts: routePath(r) })), [m]);

  // frame the whole map when it opens (after the panel has drawn, so it can be left clear)
  useEffect(() => {
    const b = mapBounds(m);
    if (!b) return;
    const t = setTimeout(() => {
      map.invalidateSize();
      const lb = L.latLngBounds(b);
      map.flyToBounds(lb, { ...panelPadding(map, lb), maxZoom: 9, duration: 0.9 });
    }, 60);
    return () => clearTimeout(t);
  }, [m, map]);

  // names that would overlap: drawn again after every move, and when the map or the pick changes
  useEffect(() => {
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => declutter(map.getContainer()));
    };
    run();
    map.on('zoomend moveend resize', run);
    return () => {
      cancelAnimationFrame(raf);
      map.off('zoomend moveend resize', run);
      map.getContainer().querySelectorAll('.bm-hide').forEach((el) => el.classList.remove('bm-hide'));
    };
  }, [map, m, focus]);

  // a land picked in the key: show all of it
  useEffect(() => {
    if (!focus) return;
    const area = m.areas?.find((a) => a.name === focus);
    const route = routes.find((r) => r.name === focus);
    const pts = area ? area.outlines.flat() : route ? route.pts : null;
    if (pts?.length) {
      const lb = L.latLngBounds(pts);
      map.flyToBounds(lb, { ...panelPadding(map, lb), maxZoom: 9, duration: 0.8 });
    }
    const pt = m.points?.find((p) => p.name === focus);
    if (pt && !map.getBounds().pad(-0.1).contains([pt.lat, pt.lon])) map.panTo([pt.lat, pt.lon]);
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {(m.areas ?? []).map((a) => {
        const on = focus === a.name;
        const dim = !!focus && !on && !!m.areas?.some((x) => x.name === focus);
        return (
          <Polygon
            key={a.name}
            positions={a.outlines}
            eventHandlers={{ click: () => onPick(a.name) }}
            pathOptions={{
              color: a.color,
              weight: on ? 3.5 : a.faint ? 1.5 : 2,
              opacity: dim ? 0.35 : 0.9,
              fillColor: a.color,
              fillOpacity: dim ? 0.06 : on ? 0.42 : a.faint ? 0.12 : 0.26,
              dashArray: a.faint ? '5 4' : undefined,
            }}
          />
        );
      })}
      {(m.areas ?? [])
        .filter((a) => !a.noLabel || focus === a.name)
        .map((a) => {
          const at: LatLon = a.label ?? middle(a.outlines[0]);
          return (
            <Marker
              key={`l-${a.name}`}
              position={at}
              icon={areaLabel(a.name, a.color, focus === a.name, a.faint)}
              eventHandlers={{ click: () => onPick(a.name) }}
              zIndexOffset={-500}
              keyboard={false}
            />
          );
        })}
      {routes.map((r) => {
        const on = focus === r.name;
        const n = r.pts.length;
        const angle = n > 1 ? mercatorAngle({ lat: r.pts[n - 2][0], lon: r.pts[n - 2][1] }, { lat: r.pts[n - 1][0], lon: r.pts[n - 1][1] }) : 0;
        return (
          <Fragment key={`r-${r.name}`}>
            <Polyline positions={r.pts} interactive={false} pathOptions={{ color: '#111', weight: on ? 7 : 5.5, opacity: 0.55 }} />
            <Polyline
              positions={r.pts}
              eventHandlers={{ click: () => onPick(r.name) }}
              pathOptions={{ color: r.color, weight: on ? 5 : 3.5, opacity: 1, dashArray: r.dashed ? '9 7' : undefined }}
            />
            {n > 1 && <Marker position={r.pts[n - 1]} icon={arrowHead(angle, r.color)} interactive={false} keyboard={false} />}
          </Fragment>
        );
      })}
      {(m.points ?? []).map((p) => (
        <Marker
          key={`p-${p.name}-${p.lat}`}
          position={[p.lat, p.lon]}
          icon={pointIcon(p, focus === p.name)}
          zIndexOffset={p.kind === 'water' || p.kind === 'region' ? -100 : p.kind === 'capital' ? 200 : 100}
          eventHandlers={{ click: () => onPick(p.name) }}
          title={p.note ? `${p.name}: ${p.note}` : p.name}
        />
      ))}
    </>
  );
}
