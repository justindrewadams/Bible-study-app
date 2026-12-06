/**
 * Your study plans: which ones you've started, and how far you've got. Kept on this device and, when signed in,
 * in the account's reading preferences (key "plans"; see App.tsx and accounts/src/worker.ts), so the phone and
 * computer agree. Places only, never Bible wording: a start date, which days are done, and which steps of the
 * days in progress you've opened. Plans go at your own pace: a missed day waits for you.
 *
 * Stored per plan as { s: "2026-12-03" (started), d: "<days done, as bits, base64url>", t: ["4.1"] (steps
 * opened on unfinished days: day.step), a: "2026-12-04" (the last day you did something) }. Compact, so many
 * plans fit within the account's size limit for preferences.
 */
import { useSyncExternalStore } from 'react';
import { builtInPlans, planFromMine, type Plan, type PlanStep } from '../data/plans';
import { getBook } from '../data/books';
import { NATIONS } from '../data/nations';
import { PERIODS } from '../data/periods';
import { SPOTS } from '../data/jerusalem';
import { PARALLELS } from '../data/parallels';
import { allJourneys } from './journeys';
import { allLists } from './lists';
import { formatOsis } from './placeInfo';

export interface Progress {
  s: string;
  d: string;
  t?: string[];
  a?: string;
}
export type PlanProgress = Record<string, Progress>;

export const MAX_PLANS = 30;
const KEY = 'plans';
const listeners = new Set<() => void>();

// ---------------------------------------------------------------- days done, as bits

const toBits = (s: string): Set<number> => {
  const out = new Set<number>();
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    for (let i = 0; i < bin.length; i++) for (let b = 0; b < 8; b++) if (bin.charCodeAt(i) & (1 << b)) out.add(i * 8 + b);
  } catch {
    /* a damaged value counts as nothing done */
  }
  return out;
};
const fromBits = (set: Set<number>): string => {
  if (!set.size) return '';
  const bytes = new Uint8Array(Math.floor(Math.max(...set) / 8) + 1);
  set.forEach((i) => (bytes[i >> 3] |= 1 << (i & 7)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const daysDone = (p: Progress | undefined) => (p ? toBits(p.d) : new Set<number>());

/** today on this device, "2026-12-03" */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---------------------------------------------------------------- cleaning (device copy, account copy)

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9-]{1,40}$|^my-(journey|list):[A-Za-z0-9_-]{1,40}$/;
const TICK = /^\d{1,3}\.\d{1,2}$/;

export function cleanPlans(v: unknown): PlanProgress {
  const out: PlanProgress = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out;
  for (const [id, raw] of Object.entries(v as Record<string, unknown>).slice(0, MAX_PLANS)) {
    if (!ID.test(id) || typeof raw !== 'object' || raw === null) continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.s !== 'string' || !DATE.test(r.s)) continue;
    const d = typeof r.d === 'string' && /^[A-Za-z0-9_-]{0,200}$/.test(r.d) ? r.d : '';
    const t = Array.isArray(r.t) ? r.t.filter((x): x is string => typeof x === 'string' && TICK.test(x)).slice(0, 30) : [];
    out[id] = { s: r.s, d, ...(t.length ? { t } : {}), ...(typeof r.a === 'string' && DATE.test(r.a) ? { a: r.a } : {}) };
  }
  return out;
}

/** Both copies together: a plan started in either is kept, and a day done in either counts as done. */
export function mergePlans(a: PlanProgress, b: PlanProgress): PlanProgress {
  const out: PlanProgress = { ...b };
  for (const [id, pa] of Object.entries(a)) {
    const pb = b[id];
    if (!pb) {
      out[id] = pa;
      continue;
    }
    const done = new Set([...toBits(pa.d), ...toBits(pb.d)]);
    const t = [...new Set([...(pa.t ?? []), ...(pb.t ?? [])])].filter((x) => !done.has(Number(x.split('.')[0]))).slice(0, 30);
    const last = [pa.a, pb.a].filter(Boolean).sort().pop();
    out[id] = { s: pa.s < pb.s ? pa.s : pb.s, d: fromBits(done), ...(t.length ? { t } : {}), ...(last ? { a: last } : {}) };
  }
  return cleanPlans(out);
}

// ---------------------------------------------------------------- the store

let current: PlanProgress = (() => {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return cleanPlans(JSON.parse(s));
  } catch {
    /* ignore */
  }
  return {};
})();

export const getPlanProgress = () => current;

export function setPlanProgress(next: PlanProgress) {
  const clean = cleanPlans(next);
  if (JSON.stringify(clean) === JSON.stringify(current)) return;
  current = clean;
  try {
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function usePlanProgress(): PlanProgress {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

const change = (id: string, f: (p: Progress) => Progress) => {
  const p = current[id];
  if (p) setPlanProgress({ ...current, [id]: f(p) });
};

export function startPlan(id: string) {
  if (current[id]) return;
  const next = { ...current };
  const list = Object.entries(next);
  // at most MAX_PLANS at once: the one touched longest ago makes room
  if (list.length >= MAX_PLANS) {
    list.sort((x, y) => (x[1].a ?? x[1].s).localeCompare(y[1].a ?? y[1].s));
    delete next[list[0][0]];
  }
  setPlanProgress({ ...next, [id]: { s: today(), d: '' } });
}

export function stopPlan(id: string) {
  const { [id]: _gone, ...rest } = current; // eslint-disable-line @typescript-eslint/no-unused-vars
  setPlanProgress(rest);
}

/** Start again from day 1 (keeps the plan in your list). */
export const restartPlan = (id: string) => change(id, () => ({ s: today(), d: '' }));

export function setDayDone(plan: Plan, day: number, done: boolean) {
  change(plan.id, (p) => {
    const set = toBits(p.d);
    if (done) set.add(day);
    else set.delete(day);
    const t = (p.t ?? []).filter((x) => Number(x.split('.')[0]) !== day);
    return { ...p, d: fromBits(set), t: t.length ? t : undefined, a: today() };
  });
}

/** A step was opened. When every step of the day has been, the day is done. */
export function tickStep(plan: Plan, day: number, step: number) {
  const p = current[plan.id];
  if (!p || toBits(p.d).has(day)) return;
  const key = `${day}.${step}`;
  const t = [...new Set([...(p.t ?? []), key])];
  const all = plan.days[day]?.steps.every((_, i) => t.includes(`${day}.${i}`));
  if (all) return setDayDone(plan, day, true);
  change(plan.id, (q) => ({ ...q, t: t.slice(-30), a: today() }));
}

export const isTicked = (p: Progress | undefined, day: number, step: number) =>
  !!p && (toBits(p.d).has(day) || (p.t ?? []).includes(`${day}.${step}`));

/** The first day not yet done (or the plan's length once all are done). */
export function nextDay(plan: Plan, p: Progress | undefined) {
  const done = daysDone(p);
  for (let i = 0; i < plan.days.length; i++) if (!done.has(i)) return i;
  return plan.days.length;
}

// ---------------------------------------------------------------- finding plans

/** Built-in plans, plus one for each of your own journeys and lists (signed in). */
export function allPlans(): Plan[] {
  const mine: Plan[] = [];
  for (const j of allJourneys()) if (j.id.startsWith('my:')) mine.push(planFromMine('journey', j, j.id.slice(3)));
  for (const l of allLists()) if (l.id.startsWith('my:')) mine.push(planFromMine('list', l, l.id.slice(3)));
  return [...builtInPlans(), ...mine];
}

export const findPlan = (id: string) => allPlans().find((p) => p.id === id);

// ---------------------------------------------------------------- words for steps and days

const chapterLabel = (book: string, from: number, to: number) => {
  const name = book === 'Ps' ? (from === to ? 'Psalm' : 'Psalms') : getBook(book).name;
  return from === to ? `${name} ${from}` : `${name} ${from}–${to}`;
};

/** A short label for a step: "Mark 1–3", "Paphos", "Moses", "The temple". */
export function stepLabel(s: PlanStep): string {
  switch (s.k) {
    case 'read':
      return chapterLabel(s.book, s.from, s.to);
    case 'verse':
      return formatOsis(s.ref);
    case 'stop': {
      const j = allJourneys().find((x) => x.id === s.journey);
      const st = j?.stops[s.i];
      return st ? (st.event ? `${st.event} (${st.place})` : st.place) : 'A journey stop';
    }
    case 'item':
      return allLists().find((x) => x.id === s.list)?.items[s.i]?.t ?? 'A list item';
    case 'period':
      return PERIODS.find((p) => p.id === s.id)?.name ?? 'A period';
    case 'person':
      return s.name;
    case 'nation':
      return NATIONS.find((n) => n.id === s.id)?.name ?? 'A nation';
    case 'spot':
      return SPOTS.find((x) => x.id === s.id)?.name ?? 'Jerusalem';
    case 'compare':
      return PARALLELS.find((x) => x.id === s.id)?.title ?? 'Compare the accounts';
    case 'words':
      return `“${s.word}” in ${formatOsis(s.ref)}`;
  }
}

/** What a step opens, in a word or two, for the plan page. */
export function stepKind(s: PlanStep): string {
  switch (s.k) {
    case 'read':
    case 'verse':
      return 'Read';
    case 'stop':
      return 'Journey';
    case 'item':
      return 'List';
    case 'period':
      return 'Period';
    case 'person':
      return 'Person';
    case 'nation':
      return 'Nation';
    case 'spot':
      return 'Jerusalem';
    case 'compare':
      return 'Compare';
    case 'words':
      return s.ref && getBook(s.ref.split('.')[0]).testament === 'OT' ? 'Hebrew' : 'Greek';
  }
}

/** "Mark 1–3 · Luke 2": a day in one line (for reminders and lists). */
export const dayLabel = (plan: Plan, day: number) =>
  plan.days[day]?.steps.filter((s) => s.k !== 'verse' || plan.days[day].steps.length === 1).map(stepLabel).join(' · ') ?? '';

/** A stretch of verses in one book (a list item's whole story). */
export interface Passage {
  book: string;
  c1: number;
  v1: number;
  c2: number;
  v2: number;
}

/** "John.2.1-11", "Gen.2.18-3.24" or "Matt.13.33" */
export function parsePassage(ref: string): Passage | null {
  const m = ref.match(/^(\w+)\.(\d+)\.(\d+)(?:-(?:(\d+)\.)?(\d+))?$/);
  if (!m) return null;
  const c1 = +m[2];
  const v1 = +m[3];
  const c2 = m[4] ? +m[4] : c1;
  return { book: m[1], c1, v1, c2, v2: m[5] ? +m[5] : v1 };
}

/** "John 2:1–11", "Genesis 2:18–3:24" */
export function passageLabel(p: Passage): string {
  const name = getBook(p.book)?.name ?? p.book;
  if (p.c1 === p.c2) return p.v1 === p.v2 ? `${name} ${p.c1}:${p.v1}` : `${name} ${p.c1}:${p.v1}–${p.v2}`;
  return `${name} ${p.c1}:${p.v1}–${p.c2}:${p.v2}`;
}

/** The list item behind a plan step, and the story to read for it. */
export function stepItem(s: PlanStep | undefined) {
  if (s?.k !== 'item') return null;
  const item = allLists().find((x) => x.id === s.list)?.items[s.i];
  if (!item) return null;
  return { item, passage: parsePassage(item.story ?? item.ref) };
}

/** The verses of a passage that fall in one chapter (for highlighting in the reader). */
export function passageIn(p: Passage | null | undefined, book: string, chapter: number): { from: number; to: number } | null {
  if (!p || p.book !== book || chapter < p.c1 || chapter > p.c2) return null;
  return { from: chapter === p.c1 ? p.v1 : 1, to: chapter === p.c2 ? p.v2 : 999 };
}
