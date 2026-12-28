/**
 * Making a class lesson (in My Content): a title, a description and steps of seven kinds: a passage, your
 * notes, a map stop, a journey or list (yours or built-in, from a chosen stop), an app page (person, nation,
 * period, Jerusalem spot) and a web link. Saves as you type; licensed Bible wording is blocked as in notes.
 * The Share box gives a link anyone can open without an account (always the latest version).
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SPOTS } from '../data/jerusalem';
import { NATIONS } from '../data/nations';
import { PERIODS } from '../data/periods';
import { allJourneys, JOURNEYS } from '../lib/journeys';
import { allLists, LISTS } from '../lib/lists';
import { findLicensedCopies, publicDomainText, type LicensedCopy } from '../lib/licenseGuard';
import { lessonPages, shareLesson, shareUrl, unshareLesson, useShares } from '../lib/lessons';
import { deleteNote, NoteConflict, saveNote, useNotes, type LessonStep, type Note } from '../lib/notes';
import { loadPeople, type PersonEntry } from '../lib/people';
import { parsePassages, spanFromOsis, spanLabel, spanToOsis, type Span } from '../lib/refs';
import { CircleMarker, MapContainer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { PLACE_BASES, PLACE_ZOOM, PLACE_ZOOM_MAX, PLACE_ZOOM_MIN, zoomWords } from '../lib/lessonMap';
import { pictureSrc, uploadPicture } from '../lib/pictures';
import LessonTiles from './LessonTiles';
import { PlaceField, type Row } from './MineEditor';

/** the formatted writing box, loaded when a step is opened for editing */
const RichText = lazy(() => import('./RichText'));

interface Props {
  note: Note;
  onStart: (noteId: string) => void;
  onOpenRef: (s: Span) => void;
  onDeleted: () => void;
}

type Step = LessonStep & { k: number; refText?: string };
let keySeq = 0;
const withKeys = (steps: LessonStep[] | undefined): Step[] =>
  (steps ?? []).map((s) => ({ ...s, k: ++keySeq, refText: s.type === 'passage' && s.ref ? labelOf(s.ref) : undefined }));

function labelOf(osis: string) {
  const s = spanFromOsis(osis);
  return s ? spanLabel(s) : osis;
}

export const STEP_KINDS: { type: LessonStep['type']; label: string; hint: string }[] = [
  { type: 'passage', label: 'Passage', hint: 'Verses to read' },
  { type: 'note', label: 'Notes', hint: 'Your teaching notes' },
  { type: 'place', label: 'Map stop', hint: 'A place to show' },
  { type: 'journey', label: 'Journey', hint: 'Follow a journey from a stop' },
  { type: 'list', label: 'List', hint: 'A study list item' },
  { type: 'page', label: 'Page', hint: 'A person, nation, period or Jerusalem spot' },
  { type: 'link', label: 'Web link', hint: 'A video or article' },
  { type: 'picture', label: 'Picture', hint: 'Upload one, or use a picture from a website' },
];

/** A short line describing a step (used here and by the lesson player). */
export function stepSummary(s: LessonStep): string {
  switch (s.type) {
    case 'passage':
      return s.ref ? labelOf(s.ref) : 'Passage';
    case 'note':
      return s.title || s.note.split('\n').find((l) => l.trim())?.replace(/^[#>*\-\s]+/, '').slice(0, 60) || 'Notes';
    case 'place':
      return s.place || 'Map stop';
    case 'journey': {
      const j = allJourneys().find((x) => x.id === s.id || x.id === `my:${s.id}` || x.id === `shared:${s.id}`);
      return `${j?.title ?? 'Journey'}, stop ${(s.index ?? 0) + 1}`;
    }
    case 'list': {
      const l = allLists().find((x) => x.id === s.id || x.id === `my:${s.id}` || x.id === `shared:${s.id}`);
      return `${l?.title ?? 'List'}, item ${(s.index ?? 0) + 1}`;
    }
    case 'page':
      return s.label || 'Page';
    case 'link':
      try {
        return s.label || new URL(s.url ?? '').hostname;
      } catch {
        return 'Web link';
      }
    case 'picture':
      return 'Picture';
  }
}

const complete = (s: Step) => {
  switch (s.type) {
    case 'passage':
      return !!s.ref;
    case 'note':
      return !!(s.note.trim() || s.title?.trim());
    case 'place':
      return s.lat != null && s.lon != null;
    case 'journey':
    case 'list':
      return !!s.id;
    case 'page':
      return !!s.pageType && !!s.id;
    case 'link':
      return /^https?:\/\/[^\s/]+\.[^\s]+/.test(s.url ?? '');
    case 'picture':
      return !!pictureSrc(s);
  }
};

/** What a step still needs before it can be saved (for the message when it isn't finished). */
const missing = (s: Step) => {
  switch (s.type) {
    case 'passage':
      return s.refText?.trim() ? 'a Bible reference the app can read, like John 13:1-17' : 'a Bible passage, like John 13:1-17';
    case 'note':
      return 'some notes or a heading';
    case 'place':
      return 'a place: search for one or tap the map';
    case 'journey':
      return 'a journey to choose';
    case 'list':
      return 'a list to choose';
    case 'page':
      return s.pageType ? 'a choice from the list (pick a name from the suggestions)' : 'what kind of page, and which one';
    case 'link':
      return 'a full web address starting with https://';
    case 'picture':
      return 'a picture: upload one, or paste a picture’s web address starting with https://';
  }
};

export default function LessonEditor({ note, onStart, onOpenRef, onDeleted }: Props) {
  // opens as a clean view; a new (empty) lesson opens ready to edit
  const [editing, setEditing] = useState(!note.steps?.length);
  const [version, setVersion] = useState(note.version);
  const [title, setTitle] = useState(note.title ?? '');
  const [summary, setSummary] = useState(note.summary ?? '');
  const [steps, setSteps] = useState<Step[]>(() => withKeys(note.steps));
  /** 'pages': the lesson shows a page (slide) at a time; page breaks group its steps */
  const [layout, setLayout] = useState<'pages' | undefined>(note.layout === 'pages' ? 'pages' : undefined);
  const [open, setOpen] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState<'saved' | 'unsaved' | 'saving' | 'blocked' | 'conflict' | 'error'>('saved');
  const [copies, setCopies] = useState<{ field: string; copy: LicensedCopy }[]>([]);
  const [conflict, setConflict] = useState<Note | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dirty = useRef(false);
  /** the latest edits and version, so a save never sends an older copy than the one on screen */
  const latest = useRef({ steps, summary, title, layout, version });
  latest.current = { steps, summary, title, layout, version: latest.current.version };
  /** the save in progress, so two saves never overlap (an overlap would look like a change on another device) */
  const inFlight = useRef<Promise<boolean> | null>(null);

  const touch = () => {
    dirty.current = true;
    setStatus('unsaved');
  };

  const saveNow = async (): Promise<boolean> => {
    if (!dirty.current) return true;
    const { steps, summary, title, layout, version } = latest.current;
    setStatus('saving');
    const found: { field: string; copy: LicensedCopy }[] = [];
    for (const c of await findLicensedCopies(summary)) found.push({ field: 'summary', copy: c });
    for (const s of steps) for (const c of await findLicensedCopies(s.note)) found.push({ field: String(s.k), copy: c });
    if (found.length) {
      setCopies(found);
      setStatus('blocked');
      return false;
    }
    setCopies([]);
    const clean = steps.filter(complete).map(({ k: _k, refText: _r, ...s }) => s); // eslint-disable-line @typescript-eslint/no-unused-vars
    // edits made while this save is on its way set `dirty` again and are saved next
    dirty.current = false;
    try {
      const saved = await saveNote({ id: note.id, version, kind: 'lesson', notebookId: null, title: title.trim(), summary, steps: clean, layout, body: '' });
      latest.current.version = saved.version;
      setVersion(saved.version);
      setStatus(dirty.current ? 'unsaved' : 'saved');
      setError(null);
      return true;
    } catch (e) {
      dirty.current = true;
      if (e instanceof NoteConflict) {
        setConflict(e.latest);
        setStatus('conflict');
      } else {
        setError(e instanceof Error ? e.message : 'Couldn’t save.');
        setStatus('error');
      }
      return false;
    }
  };

  /** Save everything on screen now, after any save already on its way. */
  const save = useCallback(async (): Promise<boolean> => {
    while (inFlight.current) await inFlight.current.catch(() => false);
    if (!dirty.current) return true;
    const p = saveNow();
    inFlight.current = p;
    let ok: boolean;
    try {
      ok = await p;
    } finally {
      // cleared before saving again: a save that waited for itself here would freeze the page
      if (inFlight.current === p) inFlight.current = null;
    }
    // something changed while it saved: save that too
    return ok && dirty.current ? save() : ok;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!dirty.current || status === 'conflict') return;
    const t = setTimeout(save, 1500);
    return () => clearTimeout(t);
  }, [steps, summary, title, layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => () => void saveRef.current(), []);

  const setStep = (k: number, patch: Partial<Step>) => {
    touch();
    setSteps((ss) => ss.map((s) => (s.k === k ? { ...s, ...patch } : s)));
  };
  /**
   * Puts step i on the page before. A lesson with no page breaks shows each step as its own page, so joining there
   * first writes those breaks out (every step but this one starts a page).
   */
  const joinToBefore = (i: number) => {
    touch();
    setSteps((ss) =>
      ss.some((s, j) => j > 0 && s.pageBreak)
        ? ss.map((s, j) => (j === i ? { ...s, pageBreak: undefined } : s))
        : ss.map((s, j) => (j === 0 ? s : { ...s, pageBreak: j === i ? undefined : true })),
    );
  };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    touch();
    setSteps((ss) => {
      const n = [...ss];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  };
  const add = (type: LessonStep['type']) => {
    const s: Step = { k: ++keySeq, type, note: '', ...(type === 'journey' || type === 'list' ? { source: 'builtin', index: 0 } : {}) };
    touch();
    setSteps((ss) => [...ss, s]);
    setOpen(s.k);
    setAdding(false);
  };
  const remove = (k: number) => {
    touch();
    setSteps((ss) => ss.filter((s) => s.k !== k));
  };

  const replaceCopy = async (f: { field: string; copy: LicensedCopy }, how: 'ref' | 'kjv' | 'web') => {
    let text = f.copy.label;
    if (how !== 'ref') {
      try {
        text = `“${await publicDomainText(how, f.copy.span)}” (${f.copy.label}, ${how.toUpperCase()})`;
      } catch {
        setError('Couldn’t load that wording right now. Try “Use the reference”.');
        return;
      }
    }
    const swap = (s: string) => s.slice(0, f.copy.start) + text + s.slice(f.copy.end);
    touch();
    if (f.field === 'summary') setSummary(swap(summary));
    else setSteps((ss) => ss.map((s) => (String(s.k) === f.field ? { ...s, note: swap(s.note) } : s)));
    setCopies((cs) => cs.filter((x) => x !== f));
  };

  const del = async () => {
    if (!confirm(`Delete “${title || 'this lesson'}”? If it is shared, the link stops working. This can’t be undone.`)) return;
    try {
      dirty.current = false;
      await deleteNote(note.id);
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t delete.');
    }
  };

  const incomplete = steps.filter((s) => !complete(s)).length;
  const statusText =
    status === 'saving'
      ? 'Saving…'
      : status === 'error' || status === 'blocked' || status === 'conflict'
        ? 'Not saved'
        : status === 'unsaved'
          ? 'Unsaved changes'
          : incomplete
            ? 'Unsaved changes: a step isn’t finished'
            : 'Saved';

  const done = async () => {
    // a step that isn't filled in can't be saved: say what it needs rather than dropping it
    const first = steps.find((s) => !complete(s));
    if (first) {
      await save(); // keep everything else
      const n = steps.indexOf(first) + 1;
      setOpen(first.k);
      setAdding(false);
      setError(`Step ${n} isn’t saved yet: it needs ${missing(first)}. Finish it or remove it, then press Done.`);
      return;
    }
    if (await save()) {
      setEditing(false);
      setOpen(null);
      setAdding(false);
      setError(null);
    }
  };

  if (!editing) {
    const shown = steps.filter(complete);
    return (
      <div className="mine-editor lesson-editor is-viewing" style={{ '--c': '#1971c2' } as React.CSSProperties}>
        <div className="note-view-head">
          <h2 className="note-page-title">{title.trim() || 'My lesson'}</h2>
          <button type="button" className="btn note-edit-btn" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
        {summary.trim() && <p className="mine-view-summary">{summary}</p>}
        <div className="mine-actions">
          <button type="button" className="btn primary" disabled={!shown.length} onClick={() => onStart(note.id)}>
            ▶ Start lesson
          </button>
        </div>
        <ShareBox noteId={note.id} />
        <h3 className="mine-h">
          {shown.length} step{shown.length === 1 ? '' : 's'}
        </h3>
        {layout === 'pages' && <p className="small muted">Shown as {lessonPages(shown).length} pages, one at a time.</p>}
        <ol className="mine-view-list">
          {shown.map((s, i) => {
            const kind = STEP_KINDS.find((x) => x.type === s.type)?.label;
            const sub = s.title && s.type === 'passage' && s.ref ? `${kind} · ${labelOf(s.ref)}` : kind;
            const pages = layout === 'pages' ? lessonPages(shown) : null;
            const startsPage = pages ? pages.findIndex((pg) => pg[0] === i) : -1;
            return (
              <li key={s.k} className={startsPage >= 0 ? 'lesson-page-start' : undefined} data-page={startsPage >= 0 ? `Page ${startsPage + 1}` : undefined}>
                <span className="mine-num">{i + 1}</span>
                <span className="mine-view-text">
                  <span className="mine-view-title">{s.title || (s.type === 'picture' && s.credit) || stepSummary(s)}</span>
                  <span className="mine-view-sub">{sub}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <div className="mine-editor lesson-editor is-editing" style={{ '--c': '#1971c2' } as React.CSSProperties}>
      <div className="note-view-head editing">
        <span className="note-editing-label">Editing</span>
        <button type="button" className="btn primary note-edit-btn" onClick={done}>
          Done
        </button>
      </div>
      <input
        className="note-title"
        value={title}
        onChange={(e) => {
          touch();
          setTitle(e.target.value);
        }}
        placeholder="Name of the lesson"
        maxLength={120}
        aria-label="Name"
      />
      <textarea
        className="note-area mine-summary"
        value={summary}
        onChange={(e) => {
          touch();
          setSummary(e.target.value);
        }}
        placeholder="A short description (optional)"
        maxLength={2000}
        rows={2}
        aria-label="Description"
      />
      <div className="lesson-layout" role="radiogroup" aria-label="How the lesson is shown">
        <span className="small muted">Show as</span>
        {(
          [
            [undefined, 'One scrolling page', 'Every step on one long page'],
            ['pages', 'Pages (slides)', 'A page at a time; presenting slides across to the next page'],
          ] as const
        ).map(([v, label, hint]) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={layout === v}
            className={`lesson-layout-opt${layout === v ? ' on' : ''}`}
            title={hint}
            onClick={() => {
              if (layout === v) return;
              touch();
              setLayout(v);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mine-actions">
        <button type="button" className="btn primary" disabled={!steps.some(complete)} onClick={async () => (await save()) && onStart(note.id)}>
          ▶ Start lesson
        </button>
        <span className="note-status muted small" aria-live="polite">
          {statusText}
        </span>
      </div>

      <ShareBox noteId={note.id} />

      <h3 className="mine-h">
        {steps.length} step{steps.length === 1 ? '' : 's'}
      </h3>
      {incomplete > 0 && (
        <p className="small muted">
          {incomplete === 1 ? 'One step isn’t' : `${incomplete} steps aren’t`} saved yet: finish filling it in.
        </p>
      )}
      <ol className="mine-stops">
        {(() => {
          // the pages as the lesson will show them
          const pages = lessonPages(steps);
          return steps.map((s, i) => (
          <li key={s.k} className={`${open === s.k ? 'open' : ''}${complete(s) ? '' : ' incomplete'}`}>
            {layout === 'pages' &&
              (i === 0 ? (
                <div className="lesson-break on first">Page 1</div>
              ) : pages.some((pg) => pg[0] === i) ? (
                <div className="lesson-break on">
                  <span>Page {pages.findIndex((pg) => pg[0] === i) + 1}</span>
                  {pages.length > 2 && (
                    <button type="button" className="link-button small" onClick={() => joinToBefore(i)} aria-label={`Join step ${i + 1} to the page before`}>
                      Join to the page before
                    </button>
                  )}
                </div>
              ) : (
                <div className="lesson-break">
                  <button type="button" className="link-button small" onClick={() => setStep(s.k, { pageBreak: true })} aria-label={`Start a new page at step ${i + 1}`}>
                    + New page here
                  </button>
                </div>
              ))}
            <div className="mine-row">
              <span className="mine-num">{i + 1}</span>
              <button type="button" className="mine-row-main" onClick={() => setOpen(open === s.k ? null : s.k)} aria-expanded={open === s.k}>
                <span className="mine-row-title">{s.title || (s.type === 'picture' && s.credit) || stepSummary(s)}</span>
                <span className="muted small">{STEP_KINDS.find((x) => x.type === s.type)?.label}</span>
              </button>
              <span className="mine-row-tools">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move step ${i + 1} up`}>
                  ▲
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === steps.length - 1} aria-label={`Move step ${i + 1} down`}>
                  ▼
                </button>
              </span>
            </div>
            {open === s.k && <StepForm step={s} onChange={(p) => setStep(s.k, p)} onRemove={() => remove(s.k)} onOpenRef={onOpenRef} />}
          </li>
          ));
        })()}
      </ol>
      {adding ? (
        <div className="lesson-add" role="group" aria-label="Add a step">
          {STEP_KINDS.map((k) => (
            <button key={k.type} type="button" className="lesson-add-kind" onClick={() => add(k.type)}>
              <strong>{k.label}</strong>
              <span className="muted small">{k.hint}</span>
            </button>
          ))}
          <button type="button" className="link-button" onClick={() => setAdding(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className="btn vn-add" onClick={() => setAdding(true)}>
          + Add a step
        </button>
      )}

      {copies.length > 0 && (
        <div className="note-blocked" role="alert">
          <strong>Not saved: this has wording from a licensed translation.</strong> The publishers don’t allow it to be
          stored or shared. Choose what to put in its place:
          {copies.map((f, i) => {
            const idx = steps.findIndex((s) => String(s.k) === f.field);
            const where = f.field === 'summary' ? 'Description' : `Step ${idx + 1}`;
            const src = f.field === 'summary' ? summary : steps[idx]?.note ?? '';
            return (
              <div key={i} className="note-copy">
                <p className="note-copy-text">
                  {where}: “{src.slice(f.copy.start, Math.min(f.copy.end, f.copy.start + 90))}
                  {f.copy.end - f.copy.start > 90 ? '…' : ''}” ({f.copy.translation}, {f.copy.label})
                </p>
                <div className="note-copy-actions">
                  <button type="button" className="btn" onClick={() => replaceCopy(f, 'ref')}>
                    Use the reference
                  </button>
                  <button type="button" className="btn" onClick={() => replaceCopy(f, 'kjv')}>
                    KJV wording
                  </button>
                  <button type="button" className="btn" onClick={() => replaceCopy(f, 'web')}>
                    WEB wording
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {conflict && (
        <div className="note-blocked" role="alert">
          <strong>This was changed on another device.</strong>
          <div className="note-copy-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setVersion(conflict.version);
                latest.current.version = conflict.version;
                setTitle(conflict.title ?? '');
                setSummary(conflict.summary ?? '');
                setSteps(withKeys(conflict.steps));
                setLayout(conflict.layout === 'pages' ? 'pages' : undefined);
                dirty.current = false;
                setStatus('saved');
                setConflict(null);
              }}
            >
              Use the newer copy
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setVersion(conflict.version);
                latest.current.version = conflict.version;
                touch();
                setConflict(null);
              }}
            >
              Keep mine
            </button>
          </div>
        </div>
      )}
      {error && <p className="acct-error">{error}</p>}
      <p className="note-own-words">
        Write in your own words; wording from the ESV, NASB, CSB or NKJV can’t be saved. Passages show in each reader’s
        own translation.
      </p>
      <div className="note-foot">
        <button type="button" className="btn primary" onClick={done}>
          Done
        </button>
        <span className="note-status muted small" aria-live="polite">
          {statusText}
        </span>
        <button type="button" className="acct-remove" onClick={del}>
          Delete lesson
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------ Share box

function ShareBox({ noteId }: { noteId: string }) {
  const { shares } = useShares();
  const share = shares.find((s) => s.noteId === noteId);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showName, setShowName] = useState(share?.showName ?? false);
  useEffect(() => setShowName(share?.showName ?? false), [share?.showName]);

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };
  const url = share ? shareUrl(share.shareId) : '';
  return (
    <div className={`share-box${share ? ' on' : ''}`}>
      {share ? (
        <>
          <strong>Shared</strong> · anyone with this link can open it, without an account. It always shows your latest
          version.
          <div className="share-row">
            <input readOnly value={url} aria-label="Lesson link" onFocus={(e) => e.target.select()} />
            <button
              type="button"
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  setError('Couldn’t copy; select the link and copy it.');
                }
              }}
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <label className="acct-check">
            <input
              type="checkbox"
              checked={showName}
              disabled={busy}
              onChange={(e) => {
                setShowName(e.target.checked);
                run(() => shareLesson(noteId, e.target.checked));
              }}
            />
            <span>Show my display name with it</span>
          </label>
          <button type="button" className="link-button" disabled={busy} onClick={() => run(() => unshareLesson(noteId))}>
            Stop sharing
          </button>
        </>
      ) : (
        <>
          <span className="muted small">Only you can see this lesson.</span>
          <label className="acct-check">
            <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} />
            <span>Show my display name with it</span>
          </label>
          <button type="button" className="btn" disabled={busy} onClick={() => run(() => shareLesson(noteId, showName))}>
            Share this lesson
          </button>
        </>
      )}
      {error && <p className="acct-error">{error}</p>}
    </div>
  );
}

// ------------------------------------------------------------------------------------ one step

let peopleCache: PersonEntry[] | null = null;

/** A picture step: upload a picture (shrunk on this device first), or use one from a website by its address. */
function PicturePick({ step, onChange }: { step: Step; onChange: (p: Partial<Step>) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const src = pictureSrc(step);
  useEffect(() => setBroken(false), [src]);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const id = await uploadPicture(file);
      onChange({ image: id, url: undefined });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'The picture couldn’t be uploaded.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="note-meta ls-pic-pick">
        <span>Picture</span>
        {src && !broken && <img className="ls-pic-preview" src={src} alt="" onError={() => setBroken(true)} />}
        {src && broken && (
          <p className="note-blocked small" role="alert">
            This picture can’t be shown. The website may not allow other sites to show it, or the address may not be a
            picture. Try uploading it instead.
          </p>
        )}
        <div className="ls-pic-actions">
          <label className={`btn${busy ? ' disabled' : ''}`}>
            {busy ? 'Uploading…' : step.image ? 'Upload a different picture' : 'Upload a picture'}
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={busy}
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {src && (
            <button type="button" className="link-button small" onClick={() => onChange({ image: undefined, url: undefined })}>
              Remove the picture
            </button>
          )}
        </div>
        {err && (
          <p className="note-blocked small" role="alert">
            {err}
          </p>
        )}
      </div>
      {!step.image && (
        <label className="note-meta">
          <span>Or the picture’s web address</span>
          <input
            value={step.url ?? ''}
            onChange={(e) => onChange({ url: e.target.value.trim() || undefined })}
            placeholder="https://… (right-click a picture → Copy image address)"
            inputMode="url"
          />
        </label>
      )}
      <label className="note-meta">
        <span>Where it’s from (shown under the picture)</span>
        <input value={step.credit ?? ''} onChange={(e) => onChange({ credit: e.target.value })} maxLength={200} placeholder="e.g. Photo: my trip to Israel, 2019 · or the website’s name" />
      </label>
      <p className="muted small">Only use pictures you have the right to use, especially in lessons you share.</p>
    </>
  );
}

function StepForm({
  step,
  onChange,
  onRemove,
  onOpenRef,
}: {
  step: Step;
  onChange: (p: Partial<Step>) => void;
  onRemove: () => void;
  onOpenRef: (s: Span) => void;
}) {
  const notes = useNotes();
  const myJourneys = notes.notes.filter((n) => n.kind === 'journey');
  const myLists = notes.notes.filter((n) => n.kind === 'list');
  const passage = step.ref ? spanFromOsis(step.ref) : null;
  return (
    <div className="mine-form">
      <label className="note-meta">
        <span>Heading for this step (optional)</span>
        <input value={step.title ?? ''} onChange={(e) => onChange({ title: e.target.value })} maxLength={120} placeholder="e.g. Jesus washes their feet" />
      </label>

      {step.type === 'passage' && (
        <label className="note-meta">
          <span>Passage</span>
          <input
            value={step.refText ?? ''}
            onChange={(e) => {
              const sp = parsePassages(e.target.value)[0];
              onChange({ refText: e.target.value, ref: sp ? spanToOsis(sp) : undefined });
            }}
            placeholder="e.g. John 13:1-17"
          />
          {passage && (
            <button type="button" className="note-ref small mine-read" onClick={() => onOpenRef(passage)}>
              Read {spanLabel(passage)}
            </button>
          )}
        </label>
      )}

      {step.type === 'place' && <LessonPlace step={step} onChange={onChange} />}

      {(step.type === 'journey' || step.type === 'list') && (
        <CollectionPick
          kind={step.type}
          step={step}
          mine={step.type === 'journey' ? myJourneys : myLists}
          onChange={onChange}
        />
      )}

      {step.type === 'page' && <PagePick step={step} onChange={onChange} />}

      {step.type === 'picture' && <PicturePick step={step} onChange={onChange} />}

      {step.type === 'link' && (
        <>
          <label className="note-meta">
            <span>Web address</span>
            <input value={step.url ?? ''} onChange={(e) => onChange({ url: e.target.value.trim() })} placeholder="https://…" inputMode="url" />
          </label>
          <label className="note-meta">
            <span>Label (optional)</span>
            <input value={step.label ?? ''} onChange={(e) => onChange({ label: e.target.value })} maxLength={120} placeholder="e.g. Video: the Upper Room" />
          </label>
        </>
      )}

      <div className="note-meta">
        <span>{step.type === 'note' ? 'Your notes' : 'Notes for this step (optional)'}</span>
        <Suspense fallback={<div className="note-text rt-area rt-loading small" />}>
          <RichText
            value={step.note}
            onChange={(note) => onChange({ note })}
            small={step.type !== 'note'}
            ariaLabel={step.type === 'note' ? 'Your notes' : 'Notes for this step'}
            placeholder="In your own words… References like John 3:16 become links."
          />
        </Suspense>
        {step.note.length > 4000 && (
          <span className={`note-count small${step.note.length > 5000 ? ' over' : ''}`}>
            {step.note.length.toLocaleString()} / 5,000
          </span>
        )}
      </div>
      <div className="note-foot">
        <button type="button" className="acct-remove" onClick={onRemove}>
          Remove this step
        </button>
      </div>
    </div>
  );
}

/** Keeps the map on the place, at the zoom chosen (and follows a place picked from the list). */
function FollowPlace({ at, zoom }: { at: [number, number] | null; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (at) map.setView(at, zoom, { animate: false });
    else map.setZoom(zoom, { animate: false });
  }, [map, at?.[0], at?.[1], zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function TapToPlace({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/**
 * A map stop's one map: the place as the lesson will show it, with Farther / Closer to choose how close it starts,
 * and the kind of map. The place moves only after "Move the spot" (a stray tap mustn't move it).
 */
function LessonPlaceMap({ step, onChange }: { step: Step; onChange: (p: Partial<Step>) => void }) {
  const at: [number, number] | null = step.lat != null && step.lon != null ? [step.lat, step.lon] : null;
  const zoom = step.zoom ?? (at ? PLACE_ZOOM : 6);
  const [moving, setMoving] = useState(false);
  // with no place yet, a tap on the map chooses one
  const tapping = moving || !at;
  const set = (z: number) => onChange({ zoom: Math.min(PLACE_ZOOM_MAX, Math.max(PLACE_ZOOM_MIN, z)) });
  return (
    <div className="ls-zoom">
      <div className="ls-zoom-head">
        <span className="ls-zoom-label">
          {at ? (
            <>
              The lesson shows: <b>{zoomWords(zoom)}</b>
            </>
          ) : (
            'Type a place above, or tap the map to choose a spot.'
          )}
        </span>
        <span className="ls-zoom-btns">
          <button type="button" className="btn small" onClick={() => set(zoom - 1)} disabled={zoom <= PLACE_ZOOM_MIN} aria-label="Farther: show more around it">
            − Farther
          </button>
          <button type="button" className="btn small" onClick={() => set(zoom + 1)} disabled={zoom >= PLACE_ZOOM_MAX} aria-label="Closer">
            + Closer
          </button>
        </span>
      </div>
      <div className="ls-zoom-opts">
        <label className="ls-zoom-opt">
          <span>Map</span>
          <select
            value={step.base ?? ''}
            onChange={(e) => onChange({ base: (e.target.value || undefined) as Step['base'] })}
            aria-label="Kind of map"
          >
            {PLACE_BASES.map((b) => (
              <option key={b.label} value={b.id ?? ''}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
        <label className="ls-zoom-opt">
          <input type="checkbox" checked={!!step.labels} onChange={(e) => onChange({ labels: e.target.checked || undefined })} />
          <span>Today’s place names</span>
        </label>
      </div>
      <div className={`ls-map ls-zoom-map${tapping ? ' tapping' : ''}`}>
        <MapContainer
          center={at ?? [31.9, 35.3]}
          zoom={zoom}
          zoomAnimation={false}
          className="ls-map-inner"
          dragging={!at}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          zoomControl={false}
          attributionControl
        >
          <FollowPlace at={at} zoom={zoom} />
          {tapping && (
            <TapToPlace
              onPick={(lat, lon) => {
                onChange({ lat, lon, placeIndex: null, place: step.place?.trim() || 'A spot on the map' });
                setMoving(false);
              }}
            />
          )}
          <LessonTiles base={step.base} labels={step.labels} />
          {at && (
            <CircleMarker center={at} radius={8} pathOptions={{ color: '#111', weight: 2.5, fillColor: '#1971c2', fillOpacity: 1 }}>
              <Tooltip permanent direction="top" offset={[0, -8]} className="ls-map-label">
                {step.place || 'Here'}
              </Tooltip>
            </CircleMarker>
          )}
        </MapContainer>
      </div>
      {at && (
        <p className="ls-zoom-move small">
          {moving ? (
            <>
              <b>Tap the map where the place should be.</b>{' '}
              <button type="button" className="link-button small" onClick={() => setMoving(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="link-button small" onClick={() => setMoving(true)}>
              Move the spot on the map
            </button>
          )}
        </p>
      )}
    </div>
  );
}

function LessonPlace({ step, onChange }: { step: Step; onChange: (p: Partial<Step>) => void }) {
  return (
    <>
      <PlaceField
        color="#1971c2"
        row={{ k: step.k, ref: '', refText: '', note: '', place: step.place, lat: step.lat, lon: step.lon, placeIndex: step.placeIndex } as Row}
        required
        onChange={(p) =>
          onChange({
            place: p.place ?? step.place,
            lat: 'lat' in p ? p.lat : step.lat,
            lon: 'lon' in p ? p.lon : step.lon,
            placeIndex: 'placeIndex' in p ? p.placeIndex : step.placeIndex,
          })
        }
        mapOpen={false}
        setMapOpen={() => {}}
        others={[]}
        ownMap
      />
      <LessonPlaceMap step={step} onChange={onChange} />
    </>
  );
}

function CollectionPick({
  kind,
  step,
  mine,
  onChange,
}: {
  kind: 'journey' | 'list';
  step: Step;
  mine: Note[];
  onChange: (p: Partial<Step>) => void;
}) {
  const builtIn = kind === 'journey' ? JOURNEYS : LISTS;
  const value = step.id ? `${step.source}:${step.id}` : '';
  const count =
    step.source === 'mine'
      ? ((kind === 'journey' ? mine.find((n) => n.id === step.id)?.stops : mine.find((n) => n.id === step.id)?.items)?.length ?? 0)
      : kind === 'journey'
        ? (JOURNEYS.find((j) => j.id === step.id)?.stops.length ?? 0)
        : (LISTS.find((l) => l.id === step.id)?.items.length ?? 0);
  const names: string[] =
    step.source === 'mine'
      ? ((kind === 'journey' ? mine.find((n) => n.id === step.id)?.stops : mine.find((n) => n.id === step.id)?.items) ?? []).map(
          (s) => (kind === 'journey' ? s.place : s.t) ?? '',
        )
      : kind === 'journey'
        ? (JOURNEYS.find((j) => j.id === step.id)?.stops.map((s) => s.event || s.place) ?? [])
        : (LISTS.find((l) => l.id === step.id)?.items.map((s) => s.t) ?? []);
  return (
    <div className="note-meta-row">
      <label className="note-meta grow">
        <span>{kind === 'journey' ? 'Journey' : 'List'}</span>
        <select
          value={value}
          onChange={(e) => {
            const [source, ...rest] = e.target.value.split(':');
            onChange({ source: source as 'builtin' | 'mine', id: rest.join(':') || undefined, index: 0 });
          }}
        >
          <option value="">Choose…</option>
          {mine.length > 0 && (
            <optgroup label={kind === 'journey' ? 'My journeys' : 'My lists'}>
              {mine.map((n) => (
                <option key={n.id} value={`mine:${n.id}`}>
                  {n.title}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={kind === 'journey' ? 'Journeys' : 'Study lists'}>
            {builtIn.map((x) => (
              <option key={x.id} value={`builtin:${x.id}`}>
                {x.title}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {count > 0 && (
        <label className="note-meta">
          <span>Start at</span>
          <select value={step.index ?? 0} onChange={(e) => onChange({ index: Number(e.target.value) })}>
            {names.map((n, i) => (
              <option key={i} value={i}>
                {i + 1}. {n.slice(0, 40)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

function PagePick({ step, onChange }: { step: Step; onChange: (p: Partial<Step>) => void }) {
  const [people, setPeople] = useState<PersonEntry[] | null>(peopleCache);
  const [q, setQ] = useState(step.pageType === 'person' ? (step.label ?? '') : '');
  useEffect(() => {
    if (step.pageType === 'person' && !people)
      loadPeople().then((p) => {
        peopleCache = p.list;
        setPeople(p.list);
      });
  }, [step.pageType, people]);
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!people || s.length < 2) return [];
    return people
      .filter((p) => p.title.toLowerCase().includes(s))
      .sort((a, b) => Number(!a.title.toLowerCase().startsWith(s)) - Number(!b.title.toLowerCase().startsWith(s)) || b.count - a.count)
      .slice(0, 8);
  }, [q, people]);
  const options =
    step.pageType === 'nation'
      ? NATIONS.map((n) => ({ id: n.id, label: n.name }))
      : step.pageType === 'period'
        ? PERIODS.map((p) => ({ id: p.id, label: `${p.n}. ${p.name}` }))
        : step.pageType === 'jerusalem'
          ? SPOTS.map((s) => ({ id: s.id, label: s.name }))
          : [];
  return (
    <>
      <label className="note-meta">
        <span>Kind of page</span>
        <select value={step.pageType ?? ''} onChange={(e) => onChange({ pageType: (e.target.value || undefined) as Step['pageType'], id: undefined, label: undefined })}>
          <option value="">Choose…</option>
          <option value="person">A person</option>
          <option value="nation">A nation</option>
          <option value="period">A period of Bible history</option>
          <option value="jerusalem">A spot in Jerusalem (Jesus’ day)</option>
        </select>
      </label>
      {step.pageType === 'person' && (
        <div className="note-meta mine-place-wrap">
          <span>Person</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name, e.g. Peter" />
          {matches.length > 0 && step.label !== q && (
            <ul className="mine-suggest" role="listbox">
              {matches.map((p) => (
                <li key={p.slug}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setQ(p.title);
                      onChange({ id: p.slug, label: p.title });
                    }}
                  >
                    {p.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {options.length > 0 && (
        <label className="note-meta">
          <span>Which</span>
          <select
            value={step.id ?? ''}
            onChange={(e) => onChange({ id: e.target.value || undefined, label: options.find((o) => o.id === e.target.value)?.label })}
          >
            <option value="">Choose…</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
