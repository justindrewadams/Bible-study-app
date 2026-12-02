/**
 * Writing a verse note from My Content (the "+" beside Verse notes): pick the verse by typing it ("jn 3 16")
 * or with Book / Chapter / Verse, see the verse in the translation being read (shown only, never saved: the
 * same as the reader), then write in the usual note box.
 */
import { useEffect, useMemo, useState } from 'react';
import { BOOKS, getBook } from '../data/books';
import {
  fetchPassage,
  findTranslation,
  FALLBACK_TRANSLATION,
  isLicensed,
  LicensedUnavailable,
  translationNotice,
  versesInChapter,
  type Translation,
} from '../lib/bible';
import { noteSpan, useNotes, type Note } from '../lib/notes';
import { parsePassages, spanLabel, type Span } from '../lib/refs';
import NoteEditor from './NoteEditor';

interface Props {
  translation: Translation;
  esvKey: string;
  onOpenRef: (s: Span) => void;
  /** the new note was deleted: back to the list of verse notes */
  onDone: (savedId: string | null) => void;
}

type Preview = { s: 'loading' } | { s: 'ok'; verses: { verse: number; text: string }[]; t: Translation } | { s: 'error' };

const short = (t: Translation) => (t.code === 'NASB1995' ? 'NASB 1995' : t.label ?? t.code.toUpperCase());

// short names people type (anything else is matched by the start of the book's name, e.g. "rom", "1 cor")
const ALIASES: Record<string, string> = {
  jn: 'John', jhn: 'John', mt: 'Matt', mk: 'Mark', mr: 'Mark', lk: 'Luke', ac: 'Acts', jg: 'Judg', jdg: 'Judg',
  ps: 'Ps', psa: 'Ps', pss: 'Ps', pr: 'Prov', ec: 'Eccl', qoh: 'Eccl', sos: 'Song', ss: 'Song', is: 'Isa',
  jr: 'Jer', la: 'Lam', ez: 'Ezek', dn: 'Dan', ho: 'Hos', jl: 'Joel', am: 'Amos', ob: 'Obad', na: 'Nah',
  zep: 'Zeph', hg: 'Hag', zc: 'Zech', ml: 'Mal', ro: 'Rom', ga: 'Gal', ep: 'Eph', php: 'Phil', ph: 'Phil',
  phm: 'Phlm', col: 'Col', tt: 'Titus', hb: 'Heb', jas: 'Jas', jm: 'Jas', jud: 'Judg', jude: 'Jude', jo: 'John',
  rv: 'Rev', re: 'Rev', ge: 'Gen', ex: 'Exod', le: 'Lev', nu: 'Num', dt: 'Deut', jos: 'Josh',
  '1jn': '1John', '2jn': '2John', '3jn': '3John', '1th': '1Thess', '2th': '2Thess', '1ti': '1Tim', '2ti': '2Tim',
  '1pe': '1Pet', '2pe': '2Pet', '1co': '1Cor', '2co': '2Cor', '1sa': '1Sam', '2sa': '2Sam', '1ki': '1Kgs',
  '2ki': '2Kgs', '1ch': '1Chr', '2ch': '2Chr',
};
const squash = (t: string) => t.toLowerCase().replace(/[\s.]+/g, '');
function findBook(name: string) {
  const q = squash(name);
  if (!q) return null;
  if (ALIASES[q]) return getBook(ALIASES[q]);
  return BOOKS.find((b) => squash(b.name) === q || b.osis.toLowerCase() === q) ?? BOOKS.find((b) => squash(b.name).startsWith(q) || b.osis.toLowerCase().startsWith(q)) ?? null;
}

/** what the typed box understood ("John 3:16", "jn 3 16", "rom 8:28-30", "ps 23"), or null */
function readTyped(text: string): { osis: string; chapter: number; verse: number; to: number | null } | null {
  if (!text.trim()) return null;
  const m = /^\s*([1-3]?\s*[a-z][a-z. ]*?)\s*(\d{1,3})(?:\s*[\s:.,]\s*(\d{1,3}))?(?:\s*[-–]\s*(\d{1,3}))?\s*$/i.exec(text);
  const b = m && findBook(m[1]);
  if (!m || !b) {
    // full names the short form doesn't cover ("Song of Solomon 2:4")
    const sp = parsePassages(text)[0];
    if (!sp) return null;
    const verse = sp.verse ?? 1;
    const to = sp.toChapter === sp.chapter && sp.toVerse != null && sp.toVerse > verse ? sp.toVerse : null;
    return { osis: sp.osis, chapter: sp.chapter, verse, to };
  }
  // one-chapter books (Jude, Philemon…): "Jude 3" is verse 3
  const oneChapter = b.chapters === 1 && !m[3];
  const chapter = oneChapter ? 1 : Number(m[2]);
  if (chapter < 1 || chapter > b.chapters) return null;
  const count = versesInChapter(b.osis, chapter);
  const verse = oneChapter ? Number(m[2]) : m[3] ? Number(m[3]) : 1;
  if (verse < 1 || verse > count) return null;
  const to = m[4] && Number(m[4]) > verse ? Math.min(Number(m[4]), count) : null;
  return { osis: b.osis, chapter, verse, to };
}

export default function NewVerseNote({ translation, esvKey, onOpenRef, onDone }: Props) {
  const store = useNotes();
  const [osis, setOsis] = useState('John');
  const [chapter, setChapter] = useState(1);
  const [verse, setVerse] = useState(1);
  const [to, setTo] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [typedBad, setTypedBad] = useState(false);
  const [writing, setWriting] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview>({ s: 'loading' });

  const book = getBook(osis);
  const verseCount = versesInChapter(osis, chapter);
  const ref = `${osis}.${chapter}.${verse}`;
  const span: Span = { osis, chapter, verse, toChapter: chapter, toVerse: to ?? verse };
  const label = spanLabel(span);

  const onType = (text: string) => {
    setTyped(text);
    const r = readTyped(text);
    setTypedBad(!!text.trim() && !r);
    if (!r) return;
    setOsis(r.osis);
    setChapter(r.chapter);
    setVerse(r.verse);
    setTo(r.to);
  };
  const pick = (o: string, c: number, v: number) => {
    setTyped('');
    setTypedBad(false);
    setOsis(o);
    setChapter(c);
    setVerse(v);
    setTo(null);
  };

  // the verse in the translation being read, a moment after the choice settles
  useEffect(() => {
    let live = true;
    setPreview({ s: 'loading' });
    const last = to ?? verse;
    const get = async (t: Translation) => {
      const vs = await fetchPassage(t, osis, chapter, { from: verse, to: last }, { esvKey });
      const mine = vs.filter((v) => v.verse >= verse && v.verse <= last).map((v) => ({ verse: v.verse, text: v.text }));
      if (!mine.length) throw new Error('no verse');
      return mine;
    };
    const timer = setTimeout(async () => {
      try {
        const verses = await get(translation);
        if (live) setPreview({ s: 'ok', verses, t: translation });
      } catch (e) {
        // a licensed translation that can't be reached right now: the public-domain WEB, labelled
        if (!(e instanceof LicensedUnavailable) && !isLicensed(translation)) return live && setPreview({ s: 'error' });
        const web = findTranslation(FALLBACK_TRANSLATION);
        try {
          const verses = await get(web);
          if (live) setPreview({ s: 'ok', verses, t: web });
        } catch {
          if (live) setPreview({ s: 'error' });
        }
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [osis, chapter, verse, to, translation, esvKey]);

  const already = useMemo(
    () =>
      store.notes.filter((n: Note) => {
        if (n.kind !== 'verse' || n.id === savedId) return false;
        const s = noteSpan(n);
        return !!s && s.osis === osis && s.chapter === chapter && (s.verse ?? 1) <= verse && (s.toVerse ?? s.verse ?? 1) >= verse;
      }).length,
    [store.notes, osis, chapter, verse, savedId],
  );

  return (
    <div className="nvn">
      <div className="notes-crumbrow">
        <h2 className="notes-h">New verse note</h2>
      </div>

      {!writing ? (
        <div className="nvn-pick">
          <label className="nvn-type">
            <span>Type a verse</span>
            <input
              value={typed}
              onChange={(e) => onType(e.target.value)}
              placeholder="John 3:16"
              aria-describedby="nvn-type-help"
              autoFocus
            />
          </label>
          <p id="nvn-type-help" className={`nvn-help${typedBad ? ' bad' : ''}`}>
            {typedBad ? 'That isn’t a verse the app knows. Try “Romans 8:28” or “ps 23 1”.' : 'Short forms work too, like “jn 3 16”.'}
          </p>
          <div className="nvn-or">
            <span>or choose</span>
          </div>
          <div className="nvn-selects">
            <label className="nvn-book">
              <span>Book</span>
              <select value={osis} onChange={(e) => pick(e.target.value, 1, 1)}>
                <optgroup label="Old Testament">
                  {BOOKS.filter((b) => b.testament === 'OT').map((b) => (
                    <option key={b.osis} value={b.osis}>
                      {b.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="New Testament">
                  {BOOKS.filter((b) => b.testament === 'NT').map((b) => (
                    <option key={b.osis} value={b.osis}>
                      {b.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
            <label>
              <span>Chapter</span>
              <select value={chapter} onChange={(e) => pick(osis, Number(e.target.value), 1)}>
                {Array.from({ length: book.chapters }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Verse</span>
              <select
                value={verse}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  const keep = to != null && to > v ? to : null;
                  pick(osis, chapter, v);
                  setTo(keep);
                }}
              >
                {Array.from({ length: verseCount }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="nvn-to">to</span>
              <select
                aria-label="To verse (optional)"
                value={to ?? ''}
                onChange={(e) => {
                  setTyped('');
                  setTypedBad(false);
                  setTo(e.target.value ? Number(e.target.value) : null);
                }}
              >
                <option value="" aria-label="Just this verse"></option>
                {Array.from({ length: verseCount - verse }, (_, i) => verse + i + 1).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ) : (
        <div className="nvn-chosen">
          <button className="link-button nvn-ref" onClick={() => onOpenRef(span)} title="Read it in the Bible">
            {label}
          </button>
          {!savedId && (
            <button className="link-button small" onClick={() => setWriting(false)}>
              Change verse
            </button>
          )}
        </div>
      )}

      <figure className="nvn-verse" aria-live="polite">
        {preview.s === 'loading' && <p className="muted small">Loading {label}…</p>}
        {preview.s === 'error' && <p className="muted small">Couldn’t load the verse right now. You can still write your note.</p>}
        {preview.s === 'ok' && (
          <>
            <blockquote>
              {preview.verses.map((v) => (
                <span key={v.verse}>
                  {preview.verses.length > 1 && <sup>{v.verse}</sup>}
                  {v.text}{' '}
                </span>
              ))}
            </blockquote>
            <figcaption>
              <strong>{label}</strong> · {short(preview.t)}
              {preview.t.id !== translation.id && ` (${short(translation)} couldn’t be reached)`}
              <span className="nvn-notice">{translationNotice(preview.t)}</span>
            </figcaption>
          </>
        )}
      </figure>

      {already > 0 && !writing && (
        <p className="muted small nvn-already">
          You have {already === 1 ? 'a note' : `${already} notes`} on this verse already. A new one is added alongside.
        </p>
      )}

      {writing ? (
        <>
          <NoteEditor
            key={ref}
            note={{ kind: 'verse', notebookId: null, ref, end: to ? `${osis}.${chapter}.${to}` : undefined, body: '' }}
            editing
            onOpenRef={onOpenRef}
            onSaved={(n) => setSavedId(n.id)}
            onDeleted={() => onDone(null)}
          />
        </>
      ) : (
        <button className="btn primary nvn-write" onClick={() => setWriting(true)}>
          Write a note on {label}
        </button>
      )}
    </div>
  );
}
