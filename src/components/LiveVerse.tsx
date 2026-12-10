/**
 * A live verse in a note ("[[John 3:16-17 | ESV]]" in the saved text, lib/noteFormat.ts). Only the reference
 * and the translation are saved; the wording is fetched each time the note is shown, through the same channels
 * as the reader (the relay for the ESV and API.Bible, with API.Bible's view tracking, and memory-only keeping
 * of licensed text). So the ESV, NASB 1995, CSB and NKJV can be shown in notes without their text being stored,
 * which the publishers' terms don't allow. Each licensed passage carries its publisher's notice.
 */
import { useEffect, useState } from 'react';
import { fetchPassage, isLicensed, translationByCode, translationNotice, versesInChapter } from '../lib/bible';
import { findRefs, spanLabel, type Span } from '../lib/refs';
import { usePersistentState } from '../lib/usePersistentState';

/** the most verses one live verse shows (a passage, not a chapter-by-chapter copy) */
export const LIVE_VERSE_MAX = 40;

/** a reference as a full span ("Psalm 23" → all of Psalm 23), or null when it isn't one */
export function verseSpan(ref: string): Span | null {
  const r = findRefs(ref)[0];
  if (!r) return null;
  const { osis, chapter, verse, toChapter, toVerse } = r;
  return verse == null ? { osis, chapter, verse: 1, toChapter, toVerse: versesInChapter(osis, toChapter) } : { osis, chapter, verse, toChapter, toVerse };
}

/** how many verses a span covers */
export function spanSize(s: Span): number {
  let n = 0;
  for (let c = s.chapter; c <= s.toChapter; c++) {
    const last = versesInChapter(s.osis, c);
    const from = c === s.chapter ? s.verse ?? 1 : 1;
    const to = c === s.toChapter ? s.toVerse ?? last : last;
    n += Math.max(0, Math.min(to, last) - from + 1);
  }
  return n;
}

interface Shown {
  chapter: number;
  verse: number;
  text: string;
}

interface Props {
  refText: string;
  code: string;
  onOpenRef?: (s: Span) => void;
}

export default function LiveVerse({ refText, code, onOpenRef }: Props) {
  const [esvKey] = usePersistentState('esvKey', '');
  const span = verseSpan(refText);
  const t = translationByCode(code);
  const label = span ? spanLabel(span) : refText;
  const [state, setState] = useState<{ verses?: Shown[]; error?: string }>({});
  const tooLong = !!span && spanSize(span) > LIVE_VERSE_MAX;

  useEffect(() => {
    if (!span || !t || tooLong) return;
    let live = true;
    setState({});
    (async () => {
      const out: Shown[] = [];
      for (let c = span.chapter; c <= span.toChapter; c++) {
        const from = c === span.chapter ? span.verse ?? 1 : 1;
        const to = c === span.toChapter ? span.toVerse ?? 999 : versesInChapter(span.osis, c);
        const got = await fetchPassage(t, span.osis, c, { from, to }, { esvKey });
        for (const v of got) if (v.verse >= from && v.verse <= to) out.push({ chapter: c, verse: v.verse, text: v.text });
      }
      if (!out.length) throw new Error('no verses');
      return out;
    })().then(
      (verses) => live && setState({ verses }),
      () => live && setState({ error: `Couldn’t load the ${t.code.toUpperCase()} wording right now.` }),
    );
    return () => {
      live = false;
    };
    // the span is rebuilt each render; its label and the translation say whether it changed
  }, [label, t?.id, esvKey, tooLong]); // eslint-disable-line react-hooks/exhaustive-deps

  const refEl =
    span && onOpenRef ? (
      <button
        type="button"
        className="note-ref"
        title={`Read ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          onOpenRef(span);
        }}
      >
        {label}
      </button>
    ) : (
      label
    );
  const codeLabel = (t?.label ?? t?.code ?? code).toUpperCase();
  let lastChapter = span?.chapter ?? 0;

  return (
    <blockquote className="live-verse" aria-busy={!state.verses && !state.error}>
      {!span || !t ? (
        <p className="live-verse-msg">{!span ? `“${refText}” isn’t a Bible reference.` : `The ${code} isn’t available here.`}</p>
      ) : tooLong ? (
        <p className="live-verse-msg">This passage is too long to show (up to {LIVE_VERSE_MAX} verses).</p>
      ) : state.error ? (
        <p className="live-verse-msg">{state.error}</p>
      ) : !state.verses ? (
        <p className="live-verse-msg">Loading…</p>
      ) : (
        <p>
          {state.verses.map((v, i) => {
            const num = v.chapter !== lastChapter ? `${v.chapter}:${v.verse}` : `${v.verse}`;
            lastChapter = v.chapter;
            return (
              <span key={i}>
                {state.verses!.length > 1 && <sup className="live-verse-num">{num}</sup>}
                {v.text}{' '}
              </span>
            );
          })}
        </p>
      )}
      <p className="live-verse-ref">
        — {refEl} ({codeLabel})
      </p>
      {t && isLicensed(t) && state.verses && (
        <p className="live-verse-notice">
          {translationNotice(t)}
          {t.provider === 'apibible' && (
            <>
              {' '}
              <a href="https://api.bible" target="_blank" rel="noreferrer">
                Text provided by API.Bible
              </a>
            </>
          )}
        </p>
      )}
    </blockquote>
  );
}
