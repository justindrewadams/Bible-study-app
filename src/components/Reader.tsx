import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import BookIntroPanel from './BookIntroPanel';
import HymnsPanel from './HymnsPanel';
import type { Span } from '../lib/refs';
import type { Heading, Verse } from '../lib/bible';
import type { ChapterGeo, Place } from '../lib/geo';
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

  return (
    <div className="reader" ref={containerRef}>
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
                  onClick={() => onSelectVerse(selected ? null : v.verse)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectVerse(selected ? null : v.verse);
                    }
                  }}
                >
                  <sup className="vnum">{v.verse}</sup>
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
                    const mark = listItem?.ref === `${book}.${chapter}.${v.verse}` ? findMark(v.text, listItem.words) : null;
                    const start = all.slice(0, i).reduce((n, p) => n + (typeof p === 'string' ? p.length : p.name.length), 0);
                    const text = typeof part === 'string' ? part : part.name;
                    const end = start + text.length;
                    const hit = mark && mark[0] < end && mark[1] > start;
                    if (typeof part === 'string') {
                      if (!hit) return <Fragment key={i}>{part}</Fragment>;
                      const a = Math.max(0, mark![0] - start);
                      const b = Math.min(text.length, mark![1] - start);
                      return (
                        <Fragment key={i}>
                          {text.slice(0, a)}
                          <mark className="list-word">{text.slice(a, b)}</mark>
                          {text.slice(b)}
                        </Fragment>
                      );
                    }
                    if ('nation' in part)
                      return (
                        <button
                          key={i}
                          className={`nation-name${hit ? ' list-word' : ''}`}
                          title={`About ${part.nation.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectNation(v.verse, part.nation.id);
                          }}
                        >
                          {part.name}
                        </button>
                      );
                    return 'person' in part ? (
                      <button
                        key={i}
                        className={`person-name${hit ? ' list-word' : ''}`}
                        title={`About ${part.person.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPerson(v.verse, part.person.slug);
                        }}
                      >
                        {part.name}
                      </button>
                    ) : (
                      <button
                        key={i}
                        className={`place-name${hit ? ' list-word' : ''}`}
                        title={`Show ${part.place.name} on the map`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPlace(v.verse, part.place);
                        }}
                      >
                        {part.name}
                      </button>
                    );
                  })}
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
