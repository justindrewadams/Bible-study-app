/**
 * The small colour bar that opens by the words you've selected (or the mark you tapped): Highlight or Underline,
 * the colours, and Remove when there is something to remove. Tapping another colour changes it.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MARK_COLORS, paintMarks, useMarks, wordColor, type Mark, type MarkKind, type MarkSeg } from '../lib/marks';

interface Props {
  book: string;
  chapter: number;
  segs: MarkSeg[];
  textId: string;
  marks: Map<number, Mark>;
  /** the end of the last word, inside the reader */
  at: { x: number; y: number };
  /** what the tapped mark is (or what was used last) */
  startKind: MarkKind | null;
  onKind: (k: MarkKind) => void;
  onClose: () => void;
}

export default function MarkBar({ book, chapter, segs, textId, marks, at, startKind, onKind, onClose }: Props) {
  const { problem } = useMarks();
  const kind: MarkKind = startKind ?? 'h';
  const ref = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(8);
  useLayoutEffect(() => {
    const el = ref.current;
    const room = el?.parentElement?.clientWidth ?? 0;
    if (el) setLeft(Math.max(8, Math.min(at.x - el.offsetWidth / 2, room - el.offsetWidth - 8)));
  }, [at.x, at.y]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // only the bar closes, not presenting
      onClose();
    };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [onClose]);

  const colors = new Set<string | undefined>();
  for (const s of segs) for (let w = s.a; w <= s.b; w++) colors.add(wordColor(marks.get(s.verse), w, kind, textId));
  const now = colors.size === 1 ? [...colors][0] : undefined;
  const any = [...colors].some(Boolean);
  const name = kind === 'h' ? 'highlight' : 'underline';
  const paint = (c: string | null) => {
    paintMarks(book, chapter, segs, kind, c, textId);
    // the selection goes, so the colour can be seen; the bar stays, to try another
    window.getSelection()?.removeAllRanges();
    if (!c) onClose();
  };

  return (
    <div
      className="mark-bar"
      ref={ref}
      style={{ '--x': `${left}px`, '--y': `${at.y}px` } as React.CSSProperties}
      role="toolbar"
      aria-label="Highlight and underline"
      // keeps the words selected while a button is pressed
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="mark-top">
        <div className="mark-kinds" role="group" aria-label="Kind of mark">
          <button aria-pressed={kind === 'h'} onClick={() => onKind('h')}>
            Highlight
          </button>
          <button aria-pressed={kind === 'u'} onClick={() => onKind('u')}>
            Underline
          </button>
        </div>
        {any && (
          <button className="mark-remove" onClick={() => paint(null)} aria-label={`Remove ${name}`}>
            Remove
          </button>
        )}
      </div>
      <div className="mark-swatches">
        {MARK_COLORS.map((c) => (
          <button
            key={c.id}
            className={`mark-swatch${kind === 'u' ? ' ul' : ''}${now === c.id ? ' on' : ''}`}
            style={{ '--c': c.hex } as React.CSSProperties}
            onClick={() => paint(c.id)}
            aria-pressed={now === c.id}
            aria-label={`${c.name} ${name}`}
            title={c.name}
          />
        ))}
      </div>
      {problem && (
        <p className="mark-msg" role="status">
          {problem}
        </p>
      )}
    </div>
  );
}
