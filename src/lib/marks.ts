/**
 * Highlights and underlines in the reader, in colours you choose (signed in): on whole verses, or on any words.
 * Kept with the account (accounts/src/marks.ts) as references, word positions and colour names, never wording.
 * A whole verse's mark shows in every translation; marked words show in the translation they were marked in,
 * since each one words the verse differently. Held in memory here and forgotten on sign-out.
 *
 * A change shows at once and is sent straight away; if it can't be sent, it is kept and tried again.
 */
import { useSyncExternalStore } from 'react';
import { AccountError, api, getAccount, onAccountChange } from './account';

export type MarkKind = 'h' | 'u';

/** words a to b (from 0) of a verse in translation t */
export interface MarkPart {
  t: string;
  k: MarkKind;
  /** a colour name, see MARK_COLORS */
  c: string;
  a: number;
  b: number;
}

export interface Mark {
  /** the whole verse's highlight and underline */
  h?: string;
  u?: string;
  p?: MarkPart[];
}

/** some words of one verse: a to b, of n words in all */
export interface MarkSeg {
  verse: number;
  a: number;
  b: number;
  n: number;
}

/** One set of colours for verse marks and for the pens used while presenting. */
export const MARK_COLORS: { id: string; name: string; hex: string }[] = [
  { id: 'yellow', name: 'Yellow', hex: '#ffd60a' },
  { id: 'orange', name: 'Orange', hex: '#ff8c1a' },
  { id: 'red', name: 'Red', hex: '#e5383b' },
  { id: 'pink', name: 'Pink', hex: '#ff5fa2' },
  { id: 'purple', name: 'Purple', hex: '#9b5de5' },
  { id: 'blue', name: 'Blue', hex: '#2f80ed' },
  { id: 'sky', name: 'Light blue', hex: '#38c6f4' },
  { id: 'teal', name: 'Teal', hex: '#12a594' },
  { id: 'green', name: 'Green', hex: '#4cbb3c' },
  { id: 'lime', name: 'Lime', hex: '#b5dd1f' },
  { id: 'brown', name: 'Brown', hex: '#a5673f' },
  { id: 'gray', name: 'Gray', hex: '#8a919a' },
];
const HEX = new Map(MARK_COLORS.map((c) => [c.id, c.hex]));
export const colorHex = (id: string | undefined) => (id ? HEX.get(id) : undefined);

interface State {
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** "Rom.8.28" -> its colours */
  marks: Record<string, Mark>;
  /** changes that couldn't be sent yet (with why, in plain words) */
  problem: string | null;
}

const EMPTY: State = { status: 'idle', marks: {}, problem: null };
let state = EMPTY;
const listeners = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export function useMarks(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** changes not yet saved (the latest for each verse), and the account they belong to */
let pending = new Map<string, Mark>();
let session = 0;
let sending = false;
let retry: ReturnType<typeof setTimeout> | undefined;

onAccountChange(() => {
  if (getAccount().status === 'signed-in' || state === EMPTY) return;
  session++;
  pending = new Map();
  sending = false;
  clearTimeout(retry);
  state = EMPTY;
  listeners.forEach((l) => l());
});

const clean = (m: Mark): Mark => ({ ...(m.h ? { h: m.h } : {}), ...(m.u ? { u: m.u } : {}), ...(m.p?.length ? { p: m.p } : {}) });

function put(marks: Record<string, Mark>, changes: Iterable<[string, Mark]>) {
  const next = { ...marks };
  for (const [ref, m] of changes) {
    if (m.h || m.u || m.p) next[ref] = m;
    else delete next[ref];
  }
  return next;
}

/** Load every mark. Safe to call often. */
export async function loadMarks(): Promise<void> {
  if (getAccount().status !== 'signed-in' || state.status === 'loading' || state.status === 'ready') return;
  const mine = session;
  emit({ status: 'loading' });
  try {
    const r = await api<{ marks: Record<string, Mark> }>('/marks');
    // (marks made while this was loading stay on top)
    if (mine === session) emit({ status: 'ready', marks: put(r.marks, pending) });
  } catch {
    if (mine === session) emit({ status: 'error' });
  }
}

/** One verse's marks after colouring (or, with null, clearing) some of its words. */
export function paintVerse(old: Mark | undefined, seg: MarkSeg, k: MarkKind, color: string | null, t: string): Mark {
  const m: Mark = { ...old };
  const others = (m.p ?? []).filter((x) => x.k !== k || x.t !== t);
  if (seg.a <= 0 && seg.b >= seg.n - 1) {
    m[k] = color ?? undefined;
    // a colour for the whole verse replaces its words' colours, in every translation
    m.p = color ? others.filter((x) => x.k !== k) : others;
    return clean(m);
  }
  let mine = (m.p ?? []).filter((x) => x.k === k && x.t === t);
  if (!color && m[k]) {
    // clearing some words of a marked verse: the rest of its words stay marked
    const whole = m[k]!;
    let from = 0;
    const gaps: MarkPart[] = [];
    for (const x of [...mine].sort((x, y) => x.a - y.a)) {
      if (x.a > from) gaps.push({ t, k, c: whole, a: from, b: x.a - 1 });
      from = x.b + 1;
    }
    if (from < seg.n) gaps.push({ t, k, c: whole, a: from, b: seg.n - 1 });
    mine = [...mine, ...gaps];
    delete m[k];
  }
  mine = mine.flatMap((x) => [
    ...(x.a < seg.a ? [{ ...x, b: Math.min(x.b, seg.a - 1) }] : []),
    ...(x.b > seg.b ? [{ ...x, a: Math.max(x.a, seg.b + 1) }] : []),
  ]);
  if (color && color !== m[k]) mine.push({ t, k, c: color, a: seg.a, b: seg.b });
  mine.sort((x, y) => x.a - y.a);
  const joined: MarkPart[] = [];
  for (const x of mine) {
    const last = joined[joined.length - 1];
    if (last && last.c === x.c && last.b + 1 >= x.a) last.b = Math.max(last.b, x.b);
    else joined.push({ ...x });
  }
  if (joined.length === 1 && joined[0].a === 0 && joined[0].b >= seg.n - 1) {
    m[k] = joined[0].c;
    joined.length = 0;
  }
  m.p = [...others, ...joined];
  return clean(m);
}

/** Highlight or underline words (or, with null, take that off them). */
export function paintMarks(osis: string, chapter: number, segs: MarkSeg[], k: MarkKind, color: string | null, t: string) {
  const changes: [string, Mark][] = segs.map((s) => {
    const ref = `${osis}.${chapter}.${s.verse}`;
    return [ref, paintVerse(state.marks[ref], s, k, color, t)];
  });
  for (const [ref, m] of changes) pending.set(ref, m);
  emit({ marks: put(state.marks, changes) });
  void send();
}

/** the colour of one word, in translation t */
export function wordColor(m: Mark | undefined, word: number, k: MarkKind, t: string): string | undefined {
  return m?.p?.find((x) => x.k === k && x.t === t && x.a <= word && x.b >= word)?.c ?? m?.[k];
}

/** The start and end of each word in a verse. */
export const wordsOf = (text: string): [number, number][] => [...text.matchAll(/\S+/g)].map((x) => [x.index!, x.index! + x[0].length]);

/** Stretches of a verse's text with the same colours: [start, end, highlight, underline]. */
export function markRuns(m: Mark | undefined, text: string, t: string): [number, number, string | undefined, string | undefined][] {
  if (!m) return [];
  const out: [number, number, string | undefined, string | undefined][] = [];
  if (!m.p?.some((x) => x.t === t)) return m.h || m.u ? [[0, text.length, m.h, m.u]] : [];
  let prevH: string | undefined;
  let prevU: string | undefined;
  wordsOf(text).forEach(([a, b], i) => {
    const h = wordColor(m, i, 'h', t);
    const u = wordColor(m, i, 'u', t);
    const last = out[out.length - 1];
    if (i > 0) {
      // the space between two words is coloured when both are
      const gapH = h === prevH ? h : undefined;
      const gapU = u === prevU ? u : undefined;
      if (last && gapH === last[2] && gapU === last[3]) last[1] = a;
      else out.push([last ? last[1] : 0, a, gapH, gapU]);
    }
    const end = out[out.length - 1];
    if (end && end[2] === h && end[3] === u) end[1] = b;
    else out.push([a, b, h, u]);
    prevH = h;
    prevU = u;
  });
  return out;
}

async function send() {
  if (sending || !pending.size) return;
  clearTimeout(retry);
  sending = true;
  const mine = session;
  const batch = [...pending].slice(0, 200);
  try {
    await api('/marks', { marks: batch.map(([ref, m]) => ({ ref, h: m.h ?? null, u: m.u ?? null, p: m.p ?? [] })) });
    if (mine !== session) return;
    // a verse changed again meanwhile is sent again
    for (const [ref, m] of batch) if (pending.get(ref) === m) pending.delete(ref);
    sending = false;
    if (state.problem) emit({ problem: null });
    void send();
  } catch (e) {
    if (mine !== session) return;
    sending = false;
    const offline = e instanceof AccountError && e.code === 'network';
    emit({ problem: offline ? 'Not saved yet: no connection. Trying again…' : `Not saved yet: ${e instanceof Error ? e.message : 'something went wrong.'}` });
    retry = setTimeout(() => void send(), 15000);
  }
}

if (typeof window !== 'undefined') window.addEventListener('online', () => void send());

/** The marks in one chapter, by verse. */
export function marksIn(osis: string, chapter: number, marks: Record<string, Mark>): Map<number, Mark> {
  const start = `${osis}.${chapter}.`;
  const out = new Map<number, Mark>();
  for (const [ref, m] of Object.entries(marks)) if (ref.startsWith(start)) out.set(Number(ref.slice(start.length)), m);
  return out;
}
