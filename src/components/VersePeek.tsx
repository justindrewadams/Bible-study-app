/**
 * A verse in a pop-up, for a quick look from a person, place, nation or other page without leaving the chapter
 * being read. "Go to chapter" opens it in the reader (what the link used to do); closing leaves everything as it
 * was. The text is in the translation being read, through the usual channels; a licensed one that can't be
 * reached right now gives way to the WEB, labelled, as elsewhere.
 */
import { useEffect, useRef, useState } from 'react';
import { getBook } from '../data/books';
import {
  FALLBACK_TRANSLATION,
  LicensedUnavailable,
  chapterPages,
  fetchPassage,
  findTranslation,
  isLicensed,
  translationNotice,
  versesInChapter,
  type Translation,
  type Verse,
} from '../lib/bible';

/** how many verses either side "Show the verses around it" adds */
const AROUND = 3;

interface Props {
  osis: string;
  chapter: number;
  /** null: the chapter as a whole (its opening shown) */
  verse: number | null;
  /** the last verse of a passage in the same chapter ("John 3:1-21"), or null for one verse */
  toVerse?: number | null;
  translation: Translation;
  esvKey: string;
  onGo: () => void;
  onClose: () => void;
}

/** the most verses a passage shows here; a longer one is cut short, with "Go to chapter" for the rest */
const MAX_PASSAGE = 40;

export default function VersePeek({ osis, chapter, verse, toVerse = null, translation, esvKey, onGo, onClose }: Props) {
  const [around, setAround] = useState(false);
  const [state, setState] = useState<{ s: 'loading' } | { s: 'error' } | { s: 'ok'; verses: Verse[]; t: Translation }>({ s: 'loading' });
  const closeRef = useRef<HTMLButtonElement>(null);
  const book = getBook(osis);
  const last = versesInChapter(osis, chapter) || 999;
  const end = verse != null && toVerse != null ? Math.min(toVerse, last, verse + MAX_PASSAGE - 1) : verse;
  const cut = verse != null && toVerse != null && end! < Math.min(toVerse, last);
  const label = `${osis === 'Ps' ? 'Psalm' : book.name} ${chapter}${verse != null ? `:${verse}${end !== verse ? `–${toVerse}` : ''}` : ''}`;
  // the verse (or passage) alone, or with a few either side; a whole chapter shows its first screen
  const from = verse == null ? 1 : around ? Math.max(1, verse - AROUND) : verse;
  const to = verse == null ? last : around ? Math.min(last, end! + AROUND) : end!;

  useEffect(() => {
    let live = true;
    setState({ s: 'loading' });
    const get = async (t: Translation) => {
      const page = verse == null ? chapterPages(t, osis, chapter)[0] : { from, to };
      const vs = await fetchPassage(t, osis, chapter, page, { esvKey });
      const mine = vs.filter((v) => v.verse >= page.from && v.verse <= page.to);
      if (!mine.length) throw new Error('no verse');
      return mine;
    };
    get(translation)
      .then((verses) => live && setState({ s: 'ok', verses, t: translation }))
      .catch(async (e) => {
        if (!(e instanceof LicensedUnavailable) && !isLicensed(translation)) return live && setState({ s: 'error' });
        const web = findTranslation(FALLBACK_TRANSLATION);
        try {
          const verses = await get(web);
          if (live) setState({ s: 'ok', verses, t: web });
        } catch {
          if (live) setState({ s: 'error' });
        }
      });
    return () => {
      live = false;
    };
  }, [osis, chapter, verse, from, to, translation, esvKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc closes the pop-up only, not the page or card underneath it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // focus goes into the pop-up, and back where it was when it closes
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => before?.focus?.();
  }, []);

  const t = state.s === 'ok' ? state.t : translation;
  return (
    <div className="modal-backdrop verse-peek-backdrop" onClick={onClose}>
      <div className="modal verse-peek" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="verse-peek-head">
          <h2>{label}</h2>
          <span className="verse-peek-tr muted small">{(t.label ?? t.code).toUpperCase()}</span>
          <button ref={closeRef} type="button" className="verse-peek-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="verse-peek-text" aria-live="polite">
          {state.s === 'loading' && <p className="muted">Loading…</p>}
          {state.s === 'error' && <p className="muted">Couldn’t load this verse right now. You can still go to the chapter.</p>}
          {state.s === 'ok' && (
            <p>
              {state.verses.map((v) => (
                <span key={v.verse} className={verse != null && (v.verse < verse || v.verse > end!) ? 'verse-peek-around' : undefined}>
                  {(state.verses.length > 1 || verse == null) && <sup>{v.verse}</sup>}
                  {v.text}{' '}
                </span>
              ))}
              {(verse == null ? state.verses[state.verses.length - 1].verse < last : cut && !around) && <span className="muted">…</span>}
            </p>
          )}
          {state.s === 'ok' && translation.id !== state.t.id && (
            <p className="muted small">The {(translation.label ?? translation.code).toUpperCase()} couldn’t be reached, so this is the WEB.</p>
          )}
        </div>
        {state.s === 'ok' && isLicensed(state.t) && (
          <p className="verse-peek-notice">
            {translationNotice(state.t)}
            {state.t.provider === 'apibible' && (
              <>
                {' '}
                <a href="https://api.bible" target="_blank" rel="noreferrer">
                  Text provided by API.Bible
                </a>
              </>
            )}
          </p>
        )}
        <div className="verse-peek-actions">
          <button type="button" className="btn primary" onClick={onGo}>
            Go to chapter
          </button>
          {verse != null && (
            <button type="button" className="btn" onClick={() => setAround(!around)} aria-pressed={around}>
              {around ? (end !== verse ? 'Just this passage' : 'Just this verse') : 'Show the verses around it'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
