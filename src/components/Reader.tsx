import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import BookIntroPanel from './BookIntroPanel';
import HymnsPanel from './HymnsPanel';
import type { Span } from '../lib/refs';
import type { Heading, Verse } from '../lib/bible';
import type { ChapterGeo, Place } from '../lib/geo';
import { colorHex, markRuns, wordColor, wordsOf, type Mark, type MarkKind, type MarkSeg } from '../lib/marks';
import MarkBar from './MarkBar';
import { journeysAtVerse, type Journey } from '../lib/journeys';
import { allLists, listsAtVerse, type StudyList } from '../lib/lists';
import { PERIODS, type Period } from '../data/periods';
import { NO_INLINE, NO_INLINE_NAMES, type PersonEntry } from '../lib/people';
import TextSizeControl, { useTextPrefs } from './TextSizeControl';
import { nationWordsIn } from '../lib/nationMentions';
import { parallelsAt, type ParallelSet } from '../data/parallels';
import type { Nation } from '../data/nations';


interface Props {
  /** shown beside the chapter title (the ribbon button) */
  headTools?: ReactNode;
  book: string;
  bookName: string;
  chapter: number;
  verses: Verse[] | null;
  loading: boolean;
  error: string | null;
  geo: ChapterGeo | null;
  selectedVerse: number | null;
  /** verses to mark as the passage being studied (a study plan's story) */
  passage?: { from: number; to: number } | null;
  onSelectVerse: (v: number | null) => void;
  onSelectPlace: (verse: number, place: Place) => void;
  /** people named in each verse */
  people: Map<number, PersonEntry[]>;
  onSelectPerson: (verse: number, slug: string) => void;
  /** a people-group word ("Philistines") was tapped */
  onSelectNation: (verse: number, id: string) => void;
  onFollowJourney: (journey: Journey, stopIndex: number) => void;
  activeJourneyId: string | null;
  activeList: { id: string; index: number } | null;
  onOpenListItem: (list: StudyList, index: number) => void;
  /** open the side-by-side accounts of an event (Compare the Gospels) */
  onCompare: (set: ParallelSet) => void;
  /** start presenting mode (computers only; hidden on phones) */
  onPresent?: () => void;
  /** open the list of every place the book names */
  onBookPlaces?: () => void;
  period: Period | null;
  onOpenPeriod: (id: string) => void;
  /** shown above the text (e.g. which part of a chapter, or why another version is shown) */
  before?: ReactNode;
  /** shown below the text (e.g. the translation's copyright notice) */
  after?: ReactNode;
  /** verses that start one of your notes (a small ✎ beside the verse number) */
  noteMarks?: Set<number>;
  onOpenNotes?: (verse: number) => void;
  /** your highlights and underlines in this chapter (undefined when signed out) */
  marks?: Map<number, Mark>;
  /** the translation shown (marked words belong to one) */
  textId: string;
  /** the words now being marked: the small colour bar shows by them */
  markTarget: MarkSeg[] | null;
  onMarkTarget: (t: MarkSeg[] | null) => void;
  /** open a passage (from “About this book”) */
  onOpenRef: (span: Span) => void;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Part = string | { name: string; place: Place } | { name: string; person: PersonEntry } | { name: string; nation: Nation } | { name: ''; heading: Heading };

/** Splits plain text around people-group words ("Philistines", "Romans"). */
function splitNations(text: string): Part[] {
  const out: Part[] = [];
  let last = 0;
  for (const [a, b, nation] of nationWordsIn(text)) {
    if (a > last) out.push(text.slice(last, a));
    out.push({ name: text.slice(a, b), nation });
    last = b;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Splits verse text so place and people names can be highlighted and tapped. */
function highlightNames(text: string, places: Place[], people: PersonEntry[]): Part[] {
  const byName = new Map<string, { place?: Place; person?: PersonEntry }>();
  for (const p of places) byName.set(p.name.toLowerCase(), { place: p });
  for (const p of people) {
    if (NO_INLINE.has(p.slug) || NO_INLINE_NAMES.has(p.name)) continue;
    const k = p.name.toLowerCase();
    if (!byName.has(k)) byName.set(k, { person: p }); // a place with the same name wins
  }
  if (!byName.size) return splitNations(text);
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const re = new RegExp(`\\b(${names.map(escapeRe).join('|')})\\b`, 'gi');
  const out: Part[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const hit = byName.get(m[0].toLowerCase())!;
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(hit.place ? { name: m[0], place: hit.place } : { name: m[0], person: hit.person! });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  // places and people come first; people-group words are found in the text between them
  return out.flatMap((p) => (typeof p === 'string' ? splitNations(p) : [p]));
}

/** Puts headings that fall inside a verse into its text, at their places. */
function withHeadings(parts: Part[], headings: Heading[]): Part[] {
  let out = parts;
  for (const heading of headings) {
    const next: Part[] = [];
    let pos = 0;
    let placed = false;
    for (const p of out) {
      const len = typeof p === 'string' ? p.length : p.name.length;
      if (!placed && len && heading.at < pos + len) {
        const cut = heading.at - pos;
        if (typeof p === 'string' && cut > 0) next.push(p.slice(0, cut), { name: '', heading }, p.slice(cut));
        else next.push({ name: '', heading }, p);
        placed = true;
      } else next.push(p);
      pos += len;
    }
    out = next;
  }
  return out;
}

/** Where the first of `words` (in order of preference) appears in the verse, as whole words. */
function findMark(text: string, words: string[] | undefined): [number, number] | null {
  for (const w of words ?? []) {
    const m = new RegExp(`(?<![\\w-])${escapeRe(w)}(?![\\w-])`, 'i').exec(text);
    if (m) return [m.index, m.index + m[0].length];
  }
  return null;
}

/** Text with your highlight behind it and your underline below. `at` is where it starts in the verse. */
function painted(text: string, at: number, runs: ReturnType<typeof markRuns>): ReactNode {
  if (!runs.some(([a, b, h, u]) => (h || u) && a < at + text.length && b > at)) return text;
  const out: ReactNode[] = [];
  let pos = at;
  const end = at + text.length;
  for (const [a, b, h, u] of runs) {
    const from = Math.max(a, pos);
    const to = Math.min(b, end);
    if (to <= from) continue;
    if (from > pos) out.push(text.slice(pos - at, from - at));
    const piece = text.slice(from - at, to - at);
    if (h || u)
      out.push(
        <span
          key={from}
          className={`verse-mark${h ? ' hl' : ''}${u ? ' ul' : ''}`}
          style={{ '--hl': colorHex(h), '--ul': colorHex(u) } as React.CSSProperties}
        >
          {piece}
        </span>,
      );
    else out.push(piece);
    pos = to;
  }
  if (pos < end) out.push(text.slice(pos - at));
  return out;
}

/** A name in the text that opens its card. Not a <button>, so words can be selected right across it. */
function Name({ className, title, onOpen, children }: { className: string; title: string; onOpen: () => void; children: ReactNode }) {
  return (
    <span
      role="button"
      tabIndex={0}
      className={className}
      title={title}
      // Chrome won't start a selection at the first letter of something Tab can reach, so for the press it isn't
      onPointerDown={(e) => {
        const el = e.currentTarget;
        const back = () => {
          el.tabIndex = 0;
          window.removeEventListener('pointerup', back);
          window.removeEventListener('pointercancel', back);
        };
        el.removeAttribute('tabindex');
        window.addEventListener('pointerup', back);
        window.addEventListener('pointercancel', back);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!selecting()) onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        onOpen();
      }}
    >
      {children}
    </span>
  );
}

/** words are selected right now (a drag that ends in a click isn't a tap) */
const selecting = () => {
  const s = window.getSelection();
  return !!s && !s.isCollapsed && !!s.toString().trim();
};

/** the pieces of a verse's own text on the page (headings inside it left out) */
function textNodes(vt: Element): Text[] {
  const w = document.createTreeWalker(vt, NodeFilter.SHOW_TEXT, (n) =>
    n.parentElement?.closest('.text-head') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  const out: Text[] = [];
  while (w.nextNode()) out.push(w.currentNode as Text);
  return out;
}

/** which characters of the verse a selection covers */
function selectedChars(vt: Element, range: Range): [number, number] | null {
  let pos = 0;
  let from = -1;
  let to = -1;
  for (const n of textNodes(vt)) {
    if (range.intersectsNode(n)) {
      const a = n === range.startContainer ? range.startOffset : 0;
      const b = n === range.endContainer ? range.endOffset : n.length;
      if (b > a) {
        if (from < 0) from = pos + a;
        to = pos + b;
      }
    }
    pos += n.length;
  }
  return from < 0 ? null : [from, to];
}

/** where the verse's character `at` ends up on the screen */
function charRect(vt: Element, at: number): DOMRect | null {
  let pos = 0;
  for (const n of textNodes(vt)) {
    if (at < pos + n.length) {
      const r = document.createRange();
      r.setStart(n, at - pos);
      r.setEnd(n, at - pos + 1);
      return r.getBoundingClientRect();
    }
    pos += n.length;
  }
  return null;
}

export default function Reader({
  headTools,
  book,
  bookName,
  chapter,
  verses,
  loading,
  error,
  geo,
  selectedVerse,
  passage,
  onSelectVerse,
  onSelectPlace,
  people: chapterPeople,
  onSelectPerson,
  onSelectNation,
  onFollowJourney,
  activeJourneyId,
  activeList,
  onOpenListItem,
  onCompare,
  onPresent,
  onBookPlaces,
  period,
  onOpenPeriod,
  before,
  after,
  noteMarks,
  onOpenNotes,
  marks,
  textId,
  markTarget,
  onMarkTarget,
  onOpenRef,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  // the open list item's word to mark inside its verse (e.g. "joy" in Galatians 5:22)
  const listItem = activeList ? allLists().find((l) => l.id === activeList.id)?.items[activeList.index] : undefined;
  const [hymnsOpen, setHymnsOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);

  useEffect(() => {
    setHymnsOpen(false);
    setIntroOpen(false);
  }, [book, chapter]);

  // reading comfort: text size step and bolder text, remembered on this device (shared with Compare the accounts)
  const { prefs: textPrefs, scale: textScale } = useTextPrefs();

  useEffect(() => {
    if (selectedVerse == null) return;
    const el = containerRef.current?.querySelector(`[data-verse="${selectedVerse}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [selectedVerse, verses]);

  useEffect(() => {
    if (selectedVerse == null) containerRef.current?.scrollTo({ top: 0 });
  }, [book, chapter]); // eslint-disable-line react-hooks/exhaustive-deps

  // a study plan's story: open at its first verse
  const passageFrom = passage?.from;
  useEffect(() => {
    if (selectedVerse != null || !passageFrom || passageFrom <= 1) return;
    let el = containerRef.current?.querySelector(`[data-verse="${passageFrom}"]`);
    // (from its heading, when it has one)
    while (el?.previousElementSibling?.classList.contains('text-head')) el = el.previousElementSibling;
    el?.scrollIntoView({ block: 'start' });
  }, [passageFrom, verses]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Marking: select words with the mouse, a finger or a pen, or tap a mark, and the colour bar opens by them
  const canMark = !!marks;
  const verseText = (n: number) => verses?.find((v) => v.verse === n)?.text ?? '';
  const latest = useRef({ verses, onMarkTarget });
  latest.current = { verses, onMarkTarget };
  useEffect(() => {
    if (!canMark) return;
    let down = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = () => {
      const root = containerRef.current;
      const sel = window.getSelection();
      if (!root || !sel || !sel.rangeCount || !selecting()) return;
      const range = sel.getRangeAt(0);
      if (!root.contains(range.startContainer) && !root.contains(range.endContainer)) return;
      const segs: MarkSeg[] = [];
      for (const vt of root.querySelectorAll<HTMLElement>('.verse-text')) {
        if (!range.intersectsNode(vt)) continue;
        const chars = selectedChars(vt, range);
        const verse = Number(vt.dataset.vt);
        const text = latest.current.verses?.find((v) => v.verse === verse)?.text ?? '';
        if (!chars) continue;
        const words = wordsOf(text);
        const hit = words.flatMap(([a, b], i) => (a < chars[1] && b > chars[0] ? [i] : []));
        if (hit.length) segs.push({ verse, a: hit[0], b: hit[hit.length - 1], n: words.length });
      }
      if (segs.length) latest.current.onMarkTarget(segs);
    };
    const soon = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => !down && read(), ms);
    };
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest('.mark-bar, .mark-open')) return;
      down = true;
      latest.current.onMarkTarget(null);
    };
    const onUp = () => {
      down = false;
      soon(10);
    };
    // (dragging the handles on a phone or tablet changes the selection without a pointer event of its own)
    const onSel = () => soon(350);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    document.addEventListener('selectionchange', onSel);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onUp, true);
      document.removeEventListener('selectionchange', onSel);
    };
  }, [canMark]);
  useEffect(() => onMarkTarget(null), [book, chapter, textId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** all the words marked together with this one, on into the verses before and after */
  const markAround = (verse: number, word: number): { segs: MarkSeg[]; kind: MarkKind } | null => {
    if (!marks || !verses) return null;
    const kind: MarkKind = wordColor(marks.get(verse), word, 'h', textId) ? 'h' : 'u';
    const color = wordColor(marks.get(verse), word, kind, textId);
    if (!color) return null;
    const all = verses.flatMap((v) => wordsOf(v.text).map((_, i, ws) => ({ verse: v.verse, i, n: ws.length })));
    const same = (x: (typeof all)[number] | undefined) => !!x && wordColor(marks.get(x.verse), x.i, kind, textId) === color;
    let a = all.findIndex((x) => x.verse === verse && x.i === word);
    let b = a;
    while (same(all[a - 1])) a--;
    while (same(all[b + 1])) b++;
    const segs: MarkSeg[] = [];
    for (const x of all.slice(a, b + 1)) {
      const last = segs[segs.length - 1];
      if (last?.verse === x.verse) last.b = x.i;
      else segs.push({ verse: x.verse, a: x.i, b: x.i, n: x.n });
    }
    return { segs, kind };
  };
  /** a tap on marked words opens the bar on that whole mark */
  const [markKind, setMarkKind] = useState<MarkKind | null>(null);
  const openMarkAt = (e: React.MouseEvent, verse: number) => {
    const vt = (e.target as Element).closest('.verse-mark') && e.currentTarget.querySelector('.verse-text');
    if (!vt) return false;
    const word = wordsOf(verseText(verse)).findIndex((_, i, ws) => {
      const r = document.createRange();
      let pos = 0;
      for (const n of textNodes(vt)) {
        const [a, b] = [Math.max(ws[i][0] - pos, 0), Math.min(ws[i][1] - pos, n.length)];
        if (a < b) {
          r.setStart(n, a);
          r.setEnd(n, b);
          for (const q of r.getClientRects())
            if (e.clientX >= q.left - 6 && e.clientX <= q.right + 6 && e.clientY >= q.top - 4 && e.clientY <= q.bottom + 4) return true;
        }
        pos += n.length;
      }
      return false;
    });
    const found = word < 0 ? null : markAround(verse, word);
    if (!found) return false;
    setMarkKind(found.kind);
    onMarkTarget(found.segs);
    return true;
  };
  const tapVerse = (e: React.MouseEvent, verse: number, selected: boolean) => {
    if (selecting()) return;
    if (!selected) openMarkAt(e, verse);
    onSelectVerse(selected ? null : verse);
  };

  // the bar sits just under the last marked word, and scrolls with the text
  const [barAt, setBarAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const root = containerRef.current;
    const last = markTarget?.[markTarget.length - 1];
    if (!root || !last) return setBarAt(null);
    const place = () => {
      const vt = root.querySelector(`[data-vt="${last.verse}"]`);
      const end = wordsOf(verseText(last.verse))[last.b]?.[1];
      const r = vt && end ? charRect(vt, end - 1) : null;
      if (!r) return setBarAt(null);
      const box = root.getBoundingClientRect();
      setBarAt({ x: r.right - box.left, y: r.bottom - box.top + root.scrollTop + 8 });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [markTarget, selectedVerse, verses, textScale]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="reader" ref={containerRef}>
      {markTarget && marks && barAt && (
        <MarkBar
          book={book}
          chapter={chapter}
          segs={markTarget}
          textId={textId}
          marks={marks}
          at={barAt}
          startKind={markKind}
          onKind={setMarkKind}
          onClose={() => onMarkTarget(null)}
        />
      )}
      <div className="chapter-head">
        <h1 className="chapter-title">
          {bookName} {chapter}
        </h1>
        <button className="hymns-btn" onClick={() => setIntroOpen(true)} title={`About ${bookName}: writer, date, setting and outline`}>
          <span aria-hidden="true">ⓘ</span> About
        </button>
        <button className="hymns-btn" onClick={() => setHymnsOpen(true)} title="Hymns for this chapter">
          <span aria-hidden="true">♪</span> Hymns
        </button>
        {onBookPlaces && (
          <button className="hymns-btn" onClick={onBookPlaces} title={`All places mentioned in ${bookName}`}>
            <span aria-hidden="true">⌖</span> Places
          </button>
        )}
        {onPresent && (
          <button
            className="hymns-btn present-btn"
            onClick={onPresent}
            title="Present on a TV or projector: full screen, large text, step with the arrow keys or a clicker"
          >
            <span aria-hidden="true">⛶</span> Present
          </button>
        )}
        {headTools}
        <TextSizeControl />
      </div>
      {introOpen && (
        <BookIntroPanel
          book={book}
          bookName={bookName}
          onClose={() => setIntroOpen(false)}
          onOpenRef={(s) => {
            setIntroOpen(false);
            onOpenRef(s);
          }}
        />
      )}
      {hymnsOpen && (
        <HymnsPanel book={book} bookName={bookName} chapter={chapter} onClose={() => setHymnsOpen(false)} />
      )}
      {period && (
        <button
          className="period-badge"
          style={{ '--c': period.color } as React.CSSProperties}
          onClick={() => onOpenPeriod(period.id)}
          title="See this period of Bible history"
        >
          <span className="pb-num">{period.n}</span>
          Period {period.n} of {PERIODS.length}: <strong>{period.name}</strong>
          <span className="muted"> · {period.dates}</span>
        </button>
      )}
      {before}
      {loading && <p className="muted">Loading…</p>}
      {error && (
        <div className="error">
          <strong>Couldn’t load this chapter.</strong> {error}
          <div className="muted">Try another translation from the menu above.</div>
        </div>
      )}
      {!loading && !error && verses && (
        <div
          className={'verses' + (textPrefs.bold ? ' bolder' : '')}
          style={{ '--text-scale': textScale } as React.CSSProperties}
        >
          {verses.map((v) => {
            const places = geo?.byVerse.get(v.verse) ?? [];
            const selected = selectedVerse === v.verse;
            const mark = marks?.get(v.verse);
            const runs = markRuns(mark, v.text, textId);
            const elsewhere = [...new Set((mark?.p ?? []).filter((x) => x.t !== textId).map((x) => x.t))];
            const inPassage = !!passage && v.verse >= passage.from && v.verse <= passage.to;
            const journeys = selected ? journeysAtVerse(book, chapter, v.verse) : [];
            // several items can share a verse (the fruit of the Spirit): show the open one, not the first
            const lists = (selected ? listsAtVerse(book, chapter, v.verse) : []).map((x) =>
              activeList?.id === x.list.id && x.list.items[activeList.index]?.ref === `${book}.${chapter}.${v.verse}`
                ? { ...x, index: activeList.index }
                : x,
            );
            return (
              <Fragment key={v.verse}>
                {v.headings
                  ?.filter((h) => h.at === 0)
                  .map((h, i) =>
                    h.kind === 'section' ? (
                      <h2 key={i} className="text-head section">
                        {h.text}
                      </h2>
                    ) : (
                      <div key={i} className={`text-head ${h.kind}`}>
                        {h.text}
                      </div>
                    ),
                  )}
                <p
                  data-verse={v.verse}
                  className={`verse${selected ? ' selected' : ''}${places.length ? ' has-places' : ''}${inPassage ? ' in-passage' : ''}`}
                  onClick={(e) => tapVerse(e, v.verse, selected)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectVerse(selected ? null : v.verse);
                    }
                  }}
                >
                  <sup
                    className={`vnum${elsewhere.length ? ' marked-elsewhere' : ''}`}
                    title={elsewhere.length ? `You marked words here in another translation (${elsewhere.map((x) => x.toUpperCase()).join(', ')})` : undefined}
                  >
                    {v.verse}
                  </sup>
                  {noteMarks?.has(v.verse) && (
                    <button
                      className="note-mark"
                      title="Your note"
                      aria-label={`Your note on verse ${v.verse}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenNotes?.(v.verse);
                      }}
                    >
                      ✎
                    </button>
                  )}
                  <span className="verse-text" data-vt={v.verse}>
                  {withHeadings(
                    highlightNames(v.text, places, chapterPeople.get(v.verse) ?? []),
                    v.headings?.filter((h) => h.at > 0) ?? [],
                  ).map((part, i, all) => {
                    if (typeof part !== 'string' && 'heading' in part)
                      return (
                        <span key={i} className={`text-head ${part.heading.kind}`}>
                          {part.heading.text}
                        </span>
                      );
                    const word = listItem?.ref === `${book}.${chapter}.${v.verse}` ? findMark(v.text, listItem.words) : null;
                    const start = all.slice(0, i).reduce((n, p) => n + (typeof p === 'string' ? p.length : p.name.length), 0);
                    const text = typeof part === 'string' ? part : part.name;
                    const end = start + text.length;
                    const hit = word && word[0] < end && word[1] > start;
                    if (typeof part === 'string') {
                      if (!hit) return <Fragment key={i}>{painted(part, start, runs)}</Fragment>;
                      const a = Math.max(0, word![0] - start);
                      const b = Math.min(text.length, word![1] - start);
                      return (
                        <Fragment key={i}>
                          {painted(text.slice(0, a), start, runs)}
                          <mark className="list-word">{painted(text.slice(a, b), start + a, runs)}</mark>
                          {painted(text.slice(b), start + b, runs)}
                        </Fragment>
                      );
                    }
                    if ('nation' in part)
                      return (
                        <Name
                          key={i}
                          className={`nation-name${hit ? ' list-word' : ''}`}
                          title={`About ${part.nation.name}`}
                          onOpen={() => onSelectNation(v.verse, part.nation.id)}
                        >
                          {painted(part.name, start, runs)}
                        </Name>
                      );
                    return 'person' in part ? (
                      <Name
                        key={i}
                        className={`person-name${hit ? ' list-word' : ''}`}
                        title={`About ${part.person.title}`}
                        onOpen={() => onSelectPerson(v.verse, part.person.slug)}
                      >
                        {painted(part.name, start, runs)}
                      </Name>
                    ) : (
                      <Name
                        key={i}
                        className={`place-name${hit ? ' list-word' : ''}`}
                        title={`Show ${part.place.name} on the map`}
                        onOpen={() => onSelectPlace(v.verse, part.place)}
                      >
                        {painted(part.name, start, runs)}
                      </Name>
                    );
                  })}
                  </span>
                  {places.length > 0 && (
                    <span className="pin" aria-label={`${places.length} place(s)`}>
                      ⌖
                    </span>
                  )}
                </p>
                {selected && parallelsAt(book, chapter, v.verse).length > 0 && (
                  <div className="verse-journeys">
                    {parallelsAt(book, chapter, v.verse).map((set) => (
                      <button key={set.id} className="chip compare-chip" onClick={() => onCompare(set)}>
                        ⇄ Compare the accounts: {set.title}
                      </button>
                    ))}
                  </div>
                )}
                {selected && lists.length > 0 && (
                  <div className="verse-journeys">
                    {lists.map(({ list, index }) => {
                      const on = activeList?.id === list.id && activeList.index === index;
                      return (
                        <button
                          key={list.id}
                          className="chip list-chip"
                          style={{ '--c': list.color } as React.CSSProperties}
                          onClick={() => onOpenListItem(list, index)}
                        >
                          {on ? '● ' : '☰ '}
                          {list.title}: {index + 1} of {list.items.length}
                        </button>
                      );
                    })}
                  </div>
                )}
                {selected && journeys.length > 0 && (
                  <div className="verse-journeys">
                    {journeys.map(({ journey, stopIndex }) => (
                      <button
                        key={journey.id}
                        className="chip"
                        style={{ '--c': journey.color } as React.CSSProperties}
                        onClick={() => onFollowJourney(journey, stopIndex)}
                      >
                        {activeJourneyId === journey.id ? '● ' : '➜ '}
                        {activeJourneyId === journey.id ? 'On' : 'Follow from'} stop {stopIndex + 1} of {journey.stops.length}:{' '}
                        {journey.title}
                      </button>
                    ))}
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      )}
      {!loading && !error && verses && after}
    </div>
  );
}
