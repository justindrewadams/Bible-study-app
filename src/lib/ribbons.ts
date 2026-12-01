/**
 * Ribbons: five markers you move around as you read, like the ribbons sewn into a printed Bible.
 * Each one holds a place only ("Rom.8" or "Rom.8.28"), never any Bible wording. They are kept on this
 * device and, when signed in, with the account's reading preferences (see App.tsx), so they follow you.
 * One ribbon may be set to follow your reading: it moves to wherever you are reading.
 */
import { useSyncExternalStore } from 'react';
import { BOOKS } from '../data/books';

export interface Ribbon {
  name: string;
  /** "Rom.8" or "Rom.8.28"; null while it hasn't been placed */
  ref: string | null;
  /** moves along with your reading */
  follow?: boolean;
}

export const RIBBON_COUNT = 5;
export const RIBBON_NAME_MAX = 24;
export const RIBBON_COLORS = ['#c23b2e', '#2f6db5', '#2e8a55', '#d19a12', '#7d4fa6'];
export const RIBBON_DEFAULT_NAMES = ['Red', 'Blue', 'Green', 'Gold', 'Purple'];

const DEFAULTS: Ribbon[] = RIBBON_DEFAULT_NAMES.map((name) => ({ name, ref: null }));
const KEY = 'ribbons';
const listeners = new Set<() => void>();

const BOOK_CH = new Map(BOOKS.map((b) => [b.osis, b.chapters]));

/** a place that exists in the Bible ("Rom.8", "Rom.8.28"), or null */
export function cleanRef(ref: unknown): string | null {
  if (typeof ref !== 'string') return null;
  const m = /^([1-3]?[A-Za-z]{2,6})\.(\d{1,3})(?:\.(\d{1,3}))?$/.exec(ref);
  if (!m) return null;
  const chapters = BOOK_CH.get(m[1]);
  const c = Number(m[2]);
  if (!chapters || c < 1 || c > chapters) return null;
  return m[3] && Number(m[3]) >= 1 ? `${m[1]}.${c}.${Number(m[3])}` : `${m[1]}.${c}`;
}

/** five ribbons, whatever came in (an old copy, the account's copy) */
export function cleanRibbons(v: unknown): Ribbon[] {
  const list = Array.isArray(v) ? v : [];
  let following = false;
  return DEFAULTS.map((d, i) => {
    const r = (list[i] ?? {}) as Partial<Ribbon>;
    const name = typeof r.name === 'string' ? r.name.replace(/\s+/g, ' ').trim().slice(0, RIBBON_NAME_MAX) : '';
    const follow = !!r.follow && !following;
    if (follow) following = true;
    return { name: name || d.name, ref: cleanRef(r.ref), ...(follow ? { follow: true } : {}) };
  });
}

let current: Ribbon[] = (() => {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return cleanRibbons(JSON.parse(s));
  } catch {
    /* ignore */
  }
  return DEFAULTS;
})();

export function getRibbons() {
  return current;
}

export function setRibbons(next: Ribbon[]) {
  const clean = cleanRibbons(next);
  if (JSON.stringify(clean) === JSON.stringify(current)) return;
  current = clean;
  try {
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function updateRibbon(i: number, change: Partial<Ribbon>) {
  setRibbons(
    current.map((r, k) => {
      if (k === i) return { ...r, ...change };
      // only one ribbon follows your reading
      if (change.follow) return { ...r, follow: false };
      return r;
    }),
  );
}

/** any ribbon placed? (an empty set isn't worth sending to the account) */
export const anyPlaced = (rs: Ribbon[]) => rs.some((r, i) => r.ref || r.follow || r.name !== RIBBON_DEFAULT_NAMES[i]);

/**
 * The account's ribbons and this device's together (on signing in): each ribbon the account has placed
 * is kept; one the account hasn't placed takes this device's place.
 */
export function mergeRibbons(account: unknown, device: Ribbon[]): Ribbon[] {
  const a = cleanRibbons(account);
  const merged = a.map((r, i) => (r.ref || !device[i].ref ? r : { ...r, ref: device[i].ref }));
  return cleanRibbons(merged);
}

export function useRibbons() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

/** "Romans 8" or "Romans 8:28" */
export function ribbonPlace(ref: string | null): string | null {
  if (!ref) return null;
  const [b, c, v] = ref.split('.');
  const name = BOOKS.find((x) => x.osis === b)?.name ?? b;
  return v ? `${name} ${c}:${v}` : `${name} ${c}`;
}
