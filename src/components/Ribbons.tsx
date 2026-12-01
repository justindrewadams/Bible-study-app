/**
 * The ribbon button beside the chapter title, and its dropdown (a panel from the bottom on phones):
 * five coloured ribbons, each marking a place. Tap one to go there; "Move here" moves it to what you're
 * reading. "Edit" renames them, clears one, or picks the one that follows your reading.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  RIBBON_COLORS,
  RIBBON_DEFAULT_NAMES,
  RIBBON_NAME_MAX,
  ribbonPlace,
  updateRibbon,
  useRibbons,
} from '../lib/ribbons';

interface Props {
  book: string;
  chapter: number;
  verse: number | null;
  onGo: (book: string, chapter: number, verse: number | null) => void;
  /** in the verse bar (a tapped verse): a smaller button, and the dropdown opens to the right */
  inVerseBar?: boolean;
}

function RibbonMark({ color, size = 14 }: { color?: string; size?: number }) {
  return (
    <svg className="rb-mark" width={size * 0.7} height={size} viewBox="0 0 10 14" aria-hidden>
      <path
        d="M1 0.75h8v12.5L5 10 1 13.25z"
        fill={color ?? 'none'}
        stroke={color ? 'none' : 'currentColor'}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Ribbons({ book, chapter, verse, onGo, inVerseBar }: Props) {
  const ribbons = useRibbons();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  // the dropdown floats over the whole page (so the map or a narrow column never cuts it off), under its button
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const b = btnRef.current?.getBoundingClientRect();
      if (!b) return;
      const w = Math.min(320, window.innerWidth - 16);
      const left = Math.max(8, Math.min(inVerseBar ? b.left : b.right - w, window.innerWidth - w - 8));
      setPos({ top: b.bottom + 6, left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, inVerseBar]);

  const here = `${book}.${chapter}${verse != null ? `.${verse}` : ''}`;
  const inChapter = (r: string | null) => !!r && (r === `${book}.${chapter}` || r.startsWith(`${book}.${chapter}.`));
  const hereColors = ribbons.map((r, i) => (inChapter(r.ref) ? RIBBON_COLORS[i] : null)).filter(Boolean) as string[];

  const saveNames = () => names.forEach((n, i) => n !== ribbons[i].name && updateRibbon(i, { name: n }));
  const close = () => {
    if (editing) saveNames();
    setEditing(false);
    setOpen(false);
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !popRef.current?.contains(e.target as Node)) closeRef.current();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      closeRef.current();
      e.stopPropagation();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const go = (r: string) => {
    const [b, c, v] = r.split('.');
    onGo(b, Number(c), v ? Number(v) : null);
    close();
  };

  const startEdit = () => {
    setNames(ribbons.map((r) => r.name));
    setEditing(true);
  };
  const doneEdit = () => {
    saveNames();
    setEditing(false);
  };

  return (
    <div className={`ribbons${inVerseBar ? ' in-verse-bar' : ''}`} ref={ref}>
      <button
        ref={btnRef}
        className={`${inVerseBar ? 'word-study-btn bookmark-btn' : 'hymns-btn'} rb-btn${open ? ' on' : ''}`}
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        title={hereColors.length ? 'Ribbons (one marks this chapter)' : 'Ribbons'}
        aria-label="Ribbons"
      >
        <span className="rb-btn-marks">
          {hereColors.length ? hereColors.slice(0, 3).map((c) => <RibbonMark key={c} color={c} />) : <RibbonMark />}
        </span>
        <span className="rb-btn-label">{inVerseBar ? 'Ribbon' : 'Ribbons'}</span>
      </button>
      {open &&
        createPortal(
        <div className="rb-layer" ref={popRef}>
          <div className="rb-backdrop" onClick={close} aria-hidden />
          <div className="rb-pop" role="dialog" aria-label="Ribbons" style={pos ? { top: pos.top, left: pos.left } : undefined}>
            <div className="rb-head">
              <h2>Ribbons</h2>
              {editing ? (
                <button className="rb-small" onClick={doneEdit}>
                  Done
                </button>
              ) : (
                <button className="rb-small" onClick={startEdit}>
                  Edit
                </button>
              )}
              <button className="rb-close" onClick={close} aria-label="Close">
                ×
              </button>
            </div>
            <ul className="rb-list">
              {ribbons.map((r, i) => {
                const place = ribbonPlace(r.ref);
                const color = RIBBON_COLORS[i];
                if (editing)
                  return (
                    <li key={i} className="rb-row editing" style={{ '--rc': color } as React.CSSProperties}>
                      <span className="rb-tab" aria-hidden />
                      <div className="rb-edit">
                        <input
                          value={names[i] ?? ''}
                          maxLength={RIBBON_NAME_MAX}
                          placeholder={RIBBON_DEFAULT_NAMES[i]}
                          aria-label={`Name of the ${RIBBON_DEFAULT_NAMES[i].toLowerCase()} ribbon`}
                          onChange={(e) => setNames(names.map((n, k) => (k === i ? e.target.value : n)))}
                          onBlur={() => names[i] !== r.name && updateRibbon(i, { name: names[i] })}
                          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                        />
                        <div className="rb-edit-row">
                          <label className="rb-follow">
                            <input
                              type="checkbox"
                              checked={!!r.follow}
                              onChange={(e) => updateRibbon(i, e.target.checked ? { follow: true, ref: here } : { follow: false })}
                            />
                            Follows my reading
                          </label>
                          {r.ref && !r.follow && (
                            <button className="rb-small rb-clear" onClick={() => updateRibbon(i, { ref: null })}>
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                const isHere = r.ref === here;
                return (
                  <li key={i} className="rb-row" style={{ '--rc': color } as React.CSSProperties}>
                    <button className="rb-go" disabled={!r.ref} onClick={() => r.ref && go(r.ref)} title={place ? `Go to ${place}` : undefined}>
                      <span className="rb-tab" aria-hidden />
                      <span className="rb-text">
                        <span className="rb-name">{r.name}</span>
                        <span className="rb-place">
                          {place ?? 'Not placed yet'}
                          {r.follow && <span className="rb-follows"> · follows your reading</span>}
                        </span>
                      </span>
                    </button>
                    {!r.follow && (
                      <button className="rb-small rb-move" disabled={isHere} onClick={() => updateRibbon(i, { ref: here })}>
                        {isHere ? 'Here' : r.ref ? 'Move here' : 'Place here'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>,
          document.body,
        )}
    </div>
  );
}
