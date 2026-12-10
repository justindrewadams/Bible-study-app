/**
 * Shows a note's writing with its simple formatting and tappable verse links.
 *
 * The formatting is kept as plain text (a small Markdown subset), and drawn here as React elements, never
 * as HTML, so nothing typed into a note can run as code:
 *   **bold**   *italic*   ++underline++   {+1|larger} / {-1|smaller}   # Heading   ## Smaller heading   - bullet   1. numbered   > quote
 *   "  - sub-point" (an outline: two spaces per level)   [[John 3:16 | ESV]] (a live verse, fetched when shown)
 */
import { Fragment, type ReactNode } from 'react';
import { findRefs, spanLabel, type Span } from '../lib/refs';
import { listLine, liveVerseLine, outline, textSizeClass, textSizeLevel, type ListLine, type OutlineList } from '../lib/noteFormat';
import LiveVerse from './LiveVerse';

interface Props {
  text: string;
  onOpenRef: (span: Span) => void;
  className?: string;
}

function inline(text: string, onOpenRef: (s: Span) => void, key = ''): ReactNode[] {
  // bold first, then italic and underline, then verse links inside plain text
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])|(?<![_\w])_(?!\s)(.+?)(?<!\s)_(?![_\w])|(?<![+\w])\+\+(?!\s)(.+?)(?<!\s)\+\+(?![+\w])|\{([+-][12])\|([^{}\n]+?)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  const plain = (s: string) => {
    let at = 0;
    for (const r of findRefs(s)) {
      if (r.start > at) out.push(s.slice(at, r.start));
      out.push(
        <button
          key={`${key}r${i++}`}
          type="button"
          className="note-ref"
          title={`Read ${spanLabel(r)}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpenRef(r);
          }}
        >
          {s.slice(r.start, r.end)}
        </button>,
      );
      at = r.end;
    }
    if (at < s.length) out.push(s.slice(at));
  };
  while ((m = re.exec(text))) {
    if (m.index > last) plain(text.slice(last, m.index));
    if (m[1] != null) out.push(<strong key={`${key}b${i++}`}>{inline(m[1], onOpenRef, `${key}b${i}`)}</strong>);
    else if (m[4] != null) out.push(<u key={`${key}u${i++}`}>{inline(m[4], onOpenRef, `${key}u${i}`)}</u>);
    else if (m[5] != null)
      out.push(
        <span key={`${key}s${i++}`} className={textSizeClass(textSizeLevel(Number(m[5])))}>
          {inline(m[6], onOpenRef, `${key}s${i}`)}
        </span>,
      );
    else out.push(<em key={`${key}i${i++}`}>{inline(m[2] ?? m[3], onOpenRef, `${key}i${i}`)}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) plain(text.slice(last));
  return out;
}

function OutlineView({ list, onOpenRef, k }: { list: OutlineList; onOpenRef: (s: Span) => void; k: string }) {
  const items = list.items.map((it, i) => (
    <li key={i}>
      {inline(it.text, onOpenRef, `${k}.${i}`)}
      {it.children.map((c, j) => (
        <OutlineView key={j} list={c} onOpenRef={onOpenRef} k={`${k}.${i}.${j}`} />
      ))}
    </li>
  ));
  return list.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
}

export default function NoteText({ text, onOpenRef, className }: Props) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: ListLine[] = [];
  let quote: string[] = [];
  const flush = () => {
    const k = blocks.length;
    if (para.length) {
      blocks.push(
        <p key={k}>
          {para.map((l, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {inline(l, onOpenRef, `${k}.${i}`)}
            </Fragment>
          ))}
        </p>,
      );
      para = [];
    }
    if (list.length) {
      outline(list).forEach((l, i) => blocks.push(<OutlineView key={`${k}l${i}`} list={l} onOpenRef={onOpenRef} k={`${k}l${i}`} />));
      list = [];
    }
    if (quote.length) {
      blocks.push(
        <blockquote key={`${k}q`}>
          {quote.map((l, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {inline(l, onOpenRef, `${k}q${i}`)}
            </Fragment>
          ))}
        </blockquote>,
      );
      quote = [];
    }
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    let m: RegExpExecArray | null;
    let li: ListLine | null;
    let lv: ReturnType<typeof liveVerseLine>;
    if (!line.trim()) {
      flush();
    } else if ((lv = liveVerseLine(line))) {
      flush();
      blocks.push(<LiveVerse key={`${blocks.length}v`} refText={lv.ref} code={lv.code} onOpenRef={onOpenRef} />);
    } else if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) {
      flush();
      const k = blocks.length;
      blocks.push(
        m[1].length === 1 ? (
          <h3 key={k}>{inline(m[2], onOpenRef, `${k}h`)}</h3>
        ) : (
          <h4 key={k}>{inline(m[2], onOpenRef, `${k}h`)}</h4>
        ),
      );
    } else if ((li = listLine(line))) {
      if (para.length || quote.length) flush();
      list.push(li);
    } else if ((m = /^>\s?(.*)$/.exec(line))) {
      if (para.length || list.length) flush();
      quote.push(m[1]);
    } else {
      if (list.length || quote.length) flush();
      para.push(line);
    }
  }
  flush();
  return <div className={`note-text${className ? ` ${className}` : ''}`}>{blocks}</div>;
}
