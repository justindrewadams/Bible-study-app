/**
 * Writing on a lesson while presenting (pen and highlighter). Each stroke belongs to the lesson step it was
 * started on, in pixels from that step's top left corner, so it scrolls and turns pages with the step.
 * Strokes last for this visit only (sessionStorage): a reload in the middle of a class keeps them; closing
 * the tab or signing out forgets them. Nothing written here is sent anywhere.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getAccount, onAccountChange } from './account';
import type { OpenLesson } from './lessons';

export interface Stroke {
  step: number;
  tool: 'pen' | 'highlighter';
  color: string;
  /** thickness in pixels */
  size: number;
  /** how wide the step was: a different width (a turned tablet) scales the stroke */
  w: number;
  /** x, y, x, y… */
  pts: number[];
}

/** a smooth line through the points */
export function strokePath(pts: number[]): string {
  const f = (n: number) => Math.round(n * 10) / 10;
  if (pts.length < 2) return '';
  let d = `M${f(pts[0])} ${f(pts[1])}`;
  if (pts.length === 2) return `${d}l0.01 0`; // a dot
  for (let i = 2; i < pts.length - 2; i += 2)
    d += `Q${f(pts[i])} ${f(pts[i + 1])} ${f((pts[i] + pts[i + 2]) / 2)} ${f((pts[i + 1] + pts[i + 3]) / 2)}`;
  return `${d}L${f(pts[pts.length - 2])} ${f(pts[pts.length - 1])}`;
}

/** does the eraser, moving from (ax, ay) to (bx, by), touch this stroke? (in the step's present pixels) */
export function strokeHit(s: Stroke, scale: number, ax: number, ay: number, bx: number, by: number, reach: number): boolean {
  const r = reach + (s.size * scale) / 2;
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
  for (let k = 0; k <= n; k++) {
    const x = ax + ((bx - ax) * k) / n;
    const y = ay + ((by - ay) * k) / n;
    for (let i = 0; i < s.pts.length; i += 2) {
      const x1 = s.pts[i] * scale;
      const y1 = s.pts[i + 1] * scale;
      const x2 = (s.pts[i + 2] ?? s.pts[i]) * scale;
      const y2 = (s.pts[i + 3] ?? s.pts[i + 1]) * scale;
      const len = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      const t = len ? Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / len)) : 0;
      if (Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1)) <= r) return true;
    }
  }
  return false;
}

const PREFIX = 'ink:';
const memory = (): Storage | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

/** a lesson that has been edited since starts clean: its steps may have moved */
function keyFor(l: OpenLesson) {
  let h = 0;
  for (const ch of JSON.stringify([l.steps, l.layout])) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `${PREFIX}${l.kind}:${l.id}:${h}`;
}

let wasIn = false;
onAccountChange(() => {
  const s = getAccount().status;
  if (s === 'signed-in') wasIn = true;
  else if (s === 'signed-out' && wasIn) {
    wasIn = false;
    const m = memory();
    if (m) for (const k of Object.keys(m)) if (k.startsWith(PREFIX)) m.removeItem(k);
  }
});

export interface Ink {
  strokes: Stroke[];
  change: (next: Stroke[]) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useInk(lesson: OpenLesson): Ink {
  const key = keyFor(lesson);
  const load = (): Stroke[] => {
    try {
      const v = JSON.parse(memory()?.getItem(key) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  const [st, setSt] = useState(() => ({ past: [] as Stroke[][], now: load(), next: [] as Stroke[][] }));
  const loaded = useRef(key);
  useEffect(() => {
    if (loaded.current === key) return;
    loaded.current = key;
    setSt({ past: [], now: load(), next: [] });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (loaded.current !== key) return;
    try {
      if (st.now.length) memory()?.setItem(key, JSON.stringify(st.now));
      else memory()?.removeItem(key);
    } catch {
      /* full: the strokes still show, they just won't survive a reload */
    }
  }, [st.now]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = useCallback((now: Stroke[]) => setSt((s) => ({ past: [...s.past.slice(-99), s.now], now, next: [] })), []);
  const undo = useCallback(
    () => setSt((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], next: [s.now, ...s.next] } : s)),
    [],
  );
  const redo = useCallback(() => setSt((s) => (s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1) } : s)), []);
  return { strokes: st.now, change, undo, redo, canUndo: !!st.past.length, canRedo: !!st.next.length };
}
