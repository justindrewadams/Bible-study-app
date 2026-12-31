/**
 * Writing on a lesson while presenting: the drawing layer on each step, and the presenter's tools.
 *
 * Pen, highlighter and eraser work with an Apple Pencil, another pen, a mouse, or a finger. Once a pen has been
 * used, fingers (and a resting hand) no longer draw: they scroll and turn pages as usual. A quick tap on a button
 * in the lesson still presses it. "Hide controls" leaves only the lesson and the writing on the screen, for a tablet
 * that is mirrored to a projector; the tool in hand keeps working. On a computer, the audience window
 * (lib/audience.ts) never shows controls at all.
 */
import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { strokeHit, strokePath, type Ink, type Stroke } from '../lib/ink';
import { audienceOpen, canOpenAudience, openAudience } from '../lib/audience';
import { MARK_COLORS } from '../lib/marks';

const PEN_COLORS = [{ id: 'black', name: 'Black', hex: '#111111' }, { id: 'white', name: 'White', hex: '#ffffff' }, ...MARK_COLORS];
const SIZES = { pen: [3, 5, 9], highlighter: [16, 26, 40] };
type DrawTool = 'pen' | 'highlighter';
type Tool = 'hand' | DrawTool | 'eraser';

const NS = 'http://www.w3.org/2000/svg';

/** Shows (or, with null, clears) the stroke being drawn, without redrawing the page. */
export function showLive(page: HTMLElement | null, s: Stroke | null) {
  if (!page) return;
  const layer = s && page.querySelector<SVGGElement>(`#ls-step-${s.step} .ls-ink.${s.tool} .ls-ink-live`);
  if (!s || !layer) {
    page.querySelectorAll('.ls-ink-live').forEach((g) => g.replaceChildren());
    return;
  }
  let p = layer.firstChild as SVGPathElement | null;
  if (!p) {
    p = document.createElementNS(NS, 'path');
    layer.append(p);
  }
  p.setAttribute('stroke', s.color);
  p.setAttribute('stroke-width', String(s.size));
  p.setAttribute('d', strokePath(s.pts));
}

const OneStroke = memo(function OneStroke({ s, i, scale }: { s: Stroke; i: number; scale: number }) {
  return (
    <path
      data-i={i}
      stroke={s.color}
      strokeWidth={s.size}
      d={strokePath(s.pts)}
      transform={Math.abs(scale - 1) > 0.002 ? `scale(${scale})` : undefined}
    />
  );
});

/** The writing on one step. */
export function StepInk({ step, strokes }: { step: number; strokes: Stroke[] }) {
  const ref = useRef<SVGSVGElement>(null);
  // the highlighter has its own layer, which darkens what is under it like real ink, so black words stay black
  const layer = (tool: DrawTool) =>
    width > 0 && strokes.map((s, i) => (s.step === step && s.tool === tool ? <OneStroke key={i} s={s} i={i} scale={width / s.w} /> : null));
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => el.offsetWidth && setWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <svg className="ls-ink highlighter" ref={ref} aria-hidden="true">
        {layer('highlighter')}
        <g className="ls-ink-live" />
      </svg>
      <svg className="ls-ink pen" aria-hidden="true">
        {layer('pen')}
        <g className="ls-ink-live" />
      </svg>
    </>
  );
}

const ICONS: Record<string, string> = {
  hand: 'M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6 7-3 0-4.500-1.500-6-4l-2-3.500c-.8-1.500 1-2.500 2-1.300L8 14',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  highlighter: 'M9 11l6-7 5 4-6 7zM9 11l5 4-2 3H8l-1-2zM4 21h9',
  eraser: 'M8 19l-4-4 9-10 7 6-7 8zM9 10l7 6M8 19h12',
  undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
  redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h3',
  screen: 'M3 4h18v12H3zM8 21h8M12 16v5',
  hide: 'M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM4 20L20 4',
};
const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);

interface Style {
  color: string;
  size: number;
}
const DEFAULTS: Record<DrawTool, Style> = { pen: { color: '#e5383b', size: 1 }, highlighter: { color: '#ffd60a', size: 1 } };
function savedStyles(): Record<DrawTool, Style> {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('inkStyles') ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

interface Props {
  page: RefObject<HTMLDivElement>;
  ink: Ink;
  /** the stroke being drawn (null: given up), and strokes as they are rubbed out, for the audience screen */
  onLive: (s: Stroke | null) => void;
  onErasing: (left: Stroke[]) => void;
}

export default function LessonInk({ page, ink, onLive, onErasing }: Props) {
  const [tool, setTool] = useState<Tool>('hand');
  const [styles, setStyles] = useState(savedStyles);
  const [open, setOpen] = useState<'colors' | 'eraser' | null>(null);
  const [hidden, setHidden] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const penSeen = useRef(false);
  const bar = useRef<HTMLDivElement>(null);
  const now = useRef({ tool, styles, ink, onLive, onErasing, hidden });
  now.current = { tool, styles, ink, onLive, onErasing, hidden };

  useEffect(() => {
    try {
      localStorage.setItem('inkStyles', JSON.stringify(styles));
    } catch {
      /* ignore */
    }
  }, [styles]);

  useEffect(() => {
    document.body.classList.toggle('present-clean', hidden);
    return () => document.body.classList.remove('present-clean');
  }, [hidden]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) now.current.ink.redo();
        else now.current.ink.undo();
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'h') setHidden((h) => !h);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // how fingers behave on the page: drawing (no pen used yet) or scrolling
  const fingers = () => {
    const el = page.current;
    if (!el) return;
    const drawing = now.current.tool !== 'hand';
    el.classList.toggle('inking', drawing);
    el.classList.toggle('finger-ink', drawing && !penSeen.current);
  };
  useEffect(() => {
    fingers();
    const el = page.current;
    return () => el?.classList.remove('inking', 'finger-ink', 'pen-near');
  }, [tool]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = page.current;
    if (!el) return;
    type Drawing = {
      id: number;
      section: HTMLElement;
      step: number;
      stroke: Stroke | null; // null: rubbing out
      left: Stroke[];
      from: { x: number; y: number };
      last: { x: number; y: number };
      moved: boolean;
      target: Element;
    };
    let d: Drawing | null = null;
    let raf = 0;
    let near: ReturnType<typeof setTimeout> | undefined;
    let fingerDown = false; // the stroke being drawn is a finger's
    let ended = 0; // when the last stroke ended: the taps and swipes it leaves behind are ignored
    let tap: { t: number; x: number; y: number } | null = null; // two fingers down: maybe a two-finger tap

    const sectionAt = (x: number, y: number): HTMLElement | null => {
      const under = document.elementFromPoint(x, y)?.closest<HTMLElement>('.ls-step');
      if (under) return under;
      let best: HTMLElement | null = null;
      let least = Infinity;
      for (const s of el.querySelectorAll<HTMLElement>('.ls-step')) {
        if (s.closest('.ls-page:not(.current)')) continue;
        const r = s.getBoundingClientRect();
        const away = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
        if (r.height && away < least) {
          least = away;
          best = s;
        }
      }
      return best;
    };
    const show = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!d?.stroke) return;
        showLive(el, d.stroke);
        now.current.onLive(d.stroke);
      });
    };
    const erase = (x: number, y: number) => {
      if (!d) return;
      let hit = false;
      const width = new Map<number, DOMRect>();
      d.left = d.left.filter((s) => {
        if (!width.has(s.step)) width.set(s.step, el.querySelector(`#ls-step-${s.step}`)?.getBoundingClientRect() ?? new DOMRect());
        const r = width.get(s.step)!;
        if (!r.width || !strokeHit(s, r.width / s.w, d!.last.x - r.left, d!.last.y - r.top, x - r.left, y - r.top, 10)) return true;
        hit = true;
        return false;
      });
      if (!hit) return;
      const left = new Set(d.left);
      // hidden at once; taken off for good (as one step to undo) when the eraser lifts
      const all = now.current.ink.strokes;
      el.querySelectorAll<SVGPathElement>('.ls-ink > path').forEach((p) => (p.style.visibility = left.has(all[Number(p.dataset.i)]) ? '' : 'hidden'));
      now.current.onErasing(d.left);
    };
    const finish = (keep: boolean) => {
      const was = d;
      d = null;
      clearTimeout(near);
      near = setTimeout(() => el.classList.remove('pen-near'), 700);
      ended = Date.now();
      cancelAnimationFrame(raf);
      bar.current?.classList.remove('drawing');
      if (!was) return;
      if (was.stroke) {
        if (keep) now.current.ink.change([...now.current.ink.strokes, was.stroke]);
        else {
          showLive(el, null);
          now.current.onLive(null);
        }
      } else {
        el.querySelectorAll<SVGPathElement>('.ls-ink > path').forEach((p) => (p.style.visibility = ''));
        if (keep && was.left.length !== now.current.ink.strokes.length) now.current.ink.change(was.left);
        else now.current.onErasing(now.current.ink.strokes);
      }
    };

    const onDown = (e: PointerEvent) => {
      setOpen(null);
      if (e.pointerType === 'pen' && !penSeen.current) {
        penSeen.current = true;
        fingers();
        if (d) finish(false); // a hand that touched down first
      }
      const { tool: t, styles: st } = now.current;
      if (d) return void e.stopPropagation();
      if (t === 'hand' || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.pointerType === 'touch' && (penSeen.current || !e.isPrimary)) return;
      const target = e.target as Element;
      if (target.closest('.ls-outline, .periods-bar, .ls-pager, .ls-foot, .leaflet-control')) return;
      const section = sectionAt(e.clientX, e.clientY);
      if (!section) return;
      e.stopPropagation();
      const r = section.getBoundingClientRect();
      const step = Number(section.id.replace('ls-step-', ''));
      const at = { x: e.clientX, y: e.clientY };
      d = { id: e.pointerId, section, step, stroke: null, left: now.current.ink.strokes, from: at, last: at, moved: false, target };
      if (t === 'eraser') erase(at.x, at.y);
      else {
        d.stroke = { step, tool: t, color: st[t].color, size: SIZES[t][st[t].size] ?? SIZES[t][1], w: r.width, pts: [Math.round((at.x - r.left) * 10) / 10, Math.round((at.y - r.top) * 10) / 10] };
      }
      fingerDown = e.pointerType === 'touch';
      bar.current?.classList.add('drawing');
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* the stroke still works inside the page */
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'pen') {
        // a pen held near the screen will draw, not scroll; soon after it goes, fingers scroll again
        el.classList.add('pen-near');
        clearTimeout(near);
        near = setTimeout(() => !d && el.classList.remove('pen-near'), 700);
      }
      if (!d || e.pointerId !== d.id) return;
      e.stopPropagation();
      const seen = e.getCoalescedEvents?.() ?? [];
      const r = d.section.getBoundingClientRect();
      for (const p of seen.length ? seen : [e]) {
        if (Math.hypot(p.clientX - d.from.x, p.clientY - d.from.y) > 5) d.moved = true;
        if (Math.hypot(p.clientX - d.last.x, p.clientY - d.last.y) < 1.5) continue;
        if (d.stroke) d.stroke.pts.push(Math.round((p.clientX - r.left) * 10) / 10, Math.round((p.clientY - r.top) * 10) / 10);
        else erase(p.clientX, p.clientY);
        d.last = { x: p.clientX, y: p.clientY };
      }
      show();
    };
    const onUp = (e: PointerEvent) => {
      if (!d || e.pointerId !== d.id) return;
      e.stopPropagation();
      // a tap on a button or link presses it, and leaves no dot
      const press = !d.moved && d.target.closest<HTMLElement>('button, a[href], [role="button"]');
      finish(!press);
      if (press) press.click();
    };
    const onCancel = (e: PointerEvent) => d && e.pointerId === d.id && finish(d.moved);
    const onLeave = (e: PointerEvent) => e.pointerType === 'pen' && !d && el.classList.remove('pen-near');

    const busy = () => !!d || Date.now() - ended < 400;
    // touches made by the pen (or a hand resting while it writes) don't scroll, swipe to another page or press things
    const onTouch = (e: TouchEvent) => {
      // controls hidden: a tap with two fingers brings them back. (The first finger may have started a stroke: drop it.)
      if (now.current.hidden && !(d && e.touches.length < 2)) {
        if (e.type === 'touchstart' && e.touches.length === 2 && (!d || (fingerDown && !d.moved))) {
          tap = { t: Date.now(), x: e.touches[0].clientX, y: e.touches[0].clientY };
          if (d) finish(false);
        } else if (e.type === 'touchmove' && tap && Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 14) tap = null;
        else if (e.type === 'touchend' && !e.touches.length) {
          if (tap && Date.now() - tap.t < 450) setHidden(false);
          tap = null;
        }
      }
      if (now.current.tool !== 'hand' && busy()) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (e.isTrusted && busy()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const noDrag = (e: Event) => now.current.tool !== 'hand' && e.preventDefault();

    const opt = { capture: true };
    const touchOpt = { capture: true, passive: false };
    el.addEventListener('pointerdown', onDown, opt);
    el.addEventListener('pointermove', onMove, opt);
    el.addEventListener('pointerup', onUp, opt);
    el.addEventListener('pointercancel', onCancel, opt);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('click', onClick, opt);
    el.addEventListener('dragstart', noDrag, opt);
    for (const t of ['touchstart', 'touchmove', 'touchend'] as const) el.addEventListener(t, onTouch, touchOpt);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(near);
      showLive(el, null);
      el.removeEventListener('pointerdown', onDown, opt);
      el.removeEventListener('pointermove', onMove, opt);
      el.removeEventListener('pointerup', onUp, opt);
      el.removeEventListener('pointercancel', onCancel, opt);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('click', onClick, opt);
      el.removeEventListener('dragstart', noDrag, opt);
      for (const t of ['touchstart', 'touchmove', 'touchend'] as const) el.removeEventListener(t, onTouch, touchOpt);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // (outside the lesson page, so nothing done to the tools counts as writing on it)
  if (hidden)
    return createPortal(
      <button className="ink-show" onClick={() => setHidden(false)} aria-label="Show the controls" title="Show the controls (H)">
        <span />
      </button>,
      document.body,
    );

  const draw = tool === 'pen' || tool === 'highlighter' ? tool : null;
  const pick = (t: Tool) => {
    setMsg(null);
    // a second tap on the pen or highlighter opens its colours; on the eraser, "clear everything"
    setOpen(t !== tool ? null : open ? null : t === 'eraser' ? 'eraser' : t === 'hand' ? null : 'colors');
    setTool(t);
  };
  const toolButton = (t: Tool, label: string) => (
    <button className={tool === t ? 'on' : ''} onClick={() => pick(t)} aria-pressed={tool === t} aria-label={label} title={label}>
      <Icon name={t} />
    </button>
  );

  return createPortal(
    <div className="ink-bar" ref={bar} role="toolbar" aria-label="Writing on the lesson">
      {open === 'colors' && draw && (
        <div className="ink-pop">
          <div className="ink-colors">
            {PEN_COLORS.map((c) => (
              <button
                key={c.id}
                className={`mark-swatch${styles[draw].color === c.hex ? ' on' : ''}`}
                style={{ '--c': c.hex } as React.CSSProperties}
                onClick={() => {
                  setStyles({ ...styles, [draw]: { ...styles[draw], color: c.hex } });
                  setOpen(null);
                }}
                aria-pressed={styles[draw].color === c.hex}
                aria-label={c.name}
                title={c.name}
              />
            ))}
          </div>
          <div className="ink-sizes" role="group" aria-label="Thickness">
            {['Thin', 'Medium', 'Thick'].map((label, i) => (
              <button
                key={label}
                className={styles[draw].size === i ? 'on' : ''}
                onClick={() => setStyles({ ...styles, [draw]: { ...styles[draw], size: i } })}
                aria-pressed={styles[draw].size === i}
                aria-label={label}
                title={label}
              >
                <span style={{ height: [3, 7, 13][i] }} />
              </button>
            ))}
          </div>
        </div>
      )}
      {open === 'eraser' && (
        <div className="ink-pop">
          <button
            className="btn"
            disabled={!ink.strokes.length}
            onClick={() => {
              ink.change([]);
              setOpen(null);
            }}
          >
            Clear all writing
          </button>
        </div>
      )}
      {msg && (
        <p className="ink-pop ink-msg" role="status">
          {msg}
        </p>
      )}
      <div className="ink-tools">
        {toolButton('hand', 'Scroll and tap')}
        {toolButton('pen', 'Pen')}
        {toolButton('highlighter', 'Highlighter')}
        {toolButton('eraser', 'Eraser')}
        {draw && (
          <button onClick={() => setOpen(open === 'colors' ? null : 'colors')} aria-expanded={open === 'colors'} aria-label="Color and thickness" title="Color and thickness">
            <span className="ink-color" style={{ background: styles[draw].color }} />
          </button>
        )}
        <span className="ink-sep" />
        <button onClick={ink.undo} disabled={!ink.canUndo} aria-label="Undo" title="Undo">
          <Icon name="undo" />
        </button>
        <button onClick={ink.redo} disabled={!ink.canRedo} aria-label="Redo" title="Redo">
          <Icon name="redo" />
        </button>
        <span className="ink-sep" />
        {canOpenAudience() && (
          <button
            onClick={() => {
              const was = audienceOpen();
              setMsg(
                openAudience()
                  ? was
                    ? null
                    : 'Drag the new window to the projector or TV and press “Full screen” there. It shows the lesson and your writing, never these controls.'
                  : 'Your browser blocked the new window. Allow pop-ups for this site, then try again.',
              );
            }}
            aria-label="Audience screen"
            title="Audience screen: a window for the projector, without your controls"
          >
            <Icon name="screen" />
          </button>
        )}
        <button
          onClick={() => {
            setOpen(null);
            setMsg(null);
            setHidden(true);
          }}
          aria-label="Hide controls"
          title="Hide controls (H). Bring them back with the small dot, a two-finger tap, or H"
        >
          <Icon name="hide" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
