import { useEffect, useState } from 'react';
import type { BookIntro } from '../data/bookIntros';
import { findRefs, type Span } from '../lib/refs';
import NoteText from './NoteText';

interface Props {
  book: string;
  bookName: string;
  onClose: () => void;
  onOpenRef: (span: Span) => void;
}

/** "About this book": writer, date, setting and outline. The data loads only when it is opened. */
export default function BookIntroPanel({ book, bookName, onClose, onOpenRef }: Props) {
  const [intro, setIntro] = useState<BookIntro | null>(null);

  useEffect(() => {
    let live = true;
    import('../data/bookIntros').then((m) => live && setIntro(m.BOOK_INTROS[book] ?? null));
    return () => {
      live = false;
    };
  }, [book]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const part = (title: string, text?: string) =>
    text && (
      <section>
        <h3>{title}</h3>
        <NoteText text={text} onOpenRef={onOpenRef} />
      </section>
    );
  const rows = (title: string, list: [string, string][]) => (
    <section>
      <h3>{title}</h3>
      <ul className="intro-rows">
        {list.map(([ref, label]) => {
          const span = findRefs(`${bookName} ${ref}`)[0];
          return (
            <li key={ref}>
              <button type="button" className="note-ref" title={`Read ${bookName} ${ref}`} onClick={() => span && onOpenRef(span)}>
                {ref}
              </button>
              <span>{label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div className="modal-backdrop hymns-backdrop" onClick={onClose}>
      <div className="modal hymns-modal intro-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`About ${bookName}`}>
        <div className="hymns-head">
          <h2>About {bookName}</h2>
          <button className="hymns-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {!intro && <p className="muted">Loading…</p>}
        {intro && (
          <>
            {part('What it’s about', intro.about)}
            {part('Writer', intro.writer)}
            {part('Written', intro.written)}
            {part('Time it covers', intro.covers)}
            {part('First readers', intro.readers)}
            {part('Background', intro.context)}
            {rows('Outline', intro.outline)}
            {rows('Well-known passages', intro.keys)}
            <p className="muted small intro-foot">A study help written for this app, not part of Scripture. Dates marked “c.” are approximate.</p>
          </>
        )}
      </div>
    </div>
  );
}
