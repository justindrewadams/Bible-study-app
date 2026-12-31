/**
 * Writing a verse note or a notebook page: the formatted writing box (RichText.tsx, no marks on screen),
 * "+ Verse text" (a live verse in any translation: only the reference is saved, the wording is fetched when the note
 * is shown), saving as you type, and the licensed-text block: wording from the ESV, NASB 1995, CSB or NKJV typed or
 * pasted into a note can't be saved (the owner's choice: block, not warn).
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { findTranslation, isLicensed, noteTranslations, translationByCode, versesInChapter } from '../lib/bible';
import { liveVerseText } from '../lib/noteFormat';
import { usePersistentState } from '../lib/usePersistentState';
import { LIVE_VERSE_MAX, spanSize, verseSpan } from './LiveVerse';
import { findLicensedCopies, publicDomainText, type LicensedCopy } from '../lib/licenseGuard';
import {
  deleteNote,
  notebooksOf,
  NoteConflict,
  PAGE_MAX,
  saveNote,
  saveNotebook,
  useNotes,
  VERSE_NOTE_MAX,
  type Note,
  type NoteDraft,
} from '../lib/notes';
import { parsePassages, spanFromOsis, spanLabel, spanToOsis, type Span } from '../lib/refs';
import NoteText from './NoteText';
import type { RichTextHandle } from './RichText';

/** the writing box loads only when someone starts writing */
const RichText = lazy(() => import('./RichText'));

interface Props {
  /** an existing note, or the starting values of a new one */
  note: Note | NoteDraft;
  /** start in writing mode (new notes do) */
  editing?: boolean;
  onOpenRef: (s: Span) => void;
  onSaved?: (n: Note) => void;
  onDeleted?: () => void;
  /** for pages: hide the notebook picker (the Notes page shows where the page is) */
  compact?: boolean;
}

type Status = 'idle' | 'saved' | 'unsaved' | 'saving' | 'blocked' | 'conflict' | 'error';

export default function NoteEditor({ note, editing: startEditing, onOpenRef, onSaved, onDeleted, compact }: Props) {
  const notes = useNotes();
  const [id, setId] = useState(note.id);
  const [version, setVersion] = useState(note.version);
  const [body, setBody] = useState(note.body);
  const [title, setTitle] = useState(note.title ?? '');
  const [date, setDate] = useState(note.date ?? '');
  const [passagesText, setPassagesText] = useState(
    (note.passages ?? [])
      .map(spanFromOsis)
      .filter((x): x is Span => !!x)
      .map(spanLabel)
      .join('; '),
  );
  const [notebookId, setNotebookId] = useState(note.notebookId);
  const [end, setEnd] = useState(note.end ?? '');
  const [editing, setEditing] = useState(!!startEditing || !note.id);
  const [status, setStatus] = useState<Status>(note.id ? 'saved' : 'idle');
  const [copies, setCopies] = useState<LicensedCopy[]>([]);
  const [conflict, setConflict] = useState<Note | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inserting, setInserting] = useState(false);
  const [newNotebook, setNewNotebook] = useState(false);
  const areaRef = useRef<RichTextHandle>(null);
  const dirty = useRef(false);
  const kind = note.kind;
  const max = kind === 'verse' ? VERSE_NOTE_MAX : PAGE_MAX;
  const start = kind === 'verse' && note.ref ? spanFromOsis(note.ref) : null;

  const draft = useCallback((): NoteDraft => {
    const base: NoteDraft = { id, version, kind, notebookId, body };
    if (kind === 'verse') return { ...base, ref: note.ref, end: end && end !== note.ref ? end : undefined };
    return { ...base, title: title.trim(), date: date || undefined, passages: parsePassages(passagesText).map(spanToOsis) };
  }, [id, version, kind, notebookId, body, note.ref, end, title, date, passagesText]);

  const save = useCallback(async () => {
    if (!dirty.current) return true;
    if (!body.trim() && !title.trim() && !id) return true; // nothing written yet
    if (body.length > max) {
      setError(`This is too long to save (${body.length.toLocaleString()} of ${max.toLocaleString()} characters). Please shorten it.`);
      setStatus('error');
      return false;
    }
    setStatus('saving');
    const found = await findLicensedCopies(body);
    if (found.length) {
      setCopies(found);
      setStatus('blocked');
      return false;
    }
    setCopies([]);
    try {
      dirty.current = false;
      const saved = await saveNote(draft());
      setId(saved.id);
      setVersion(saved.version);
      setStatus('saved');
      setError(null);
      onSaved?.(saved);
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
  }, [body, title, id, draft, onSaved, max]);

  // save a moment after typing stops
  useEffect(() => {
    if (!dirty.current || status === 'conflict') return;
    const t = setTimeout(save, 1500);
    return () => clearTimeout(t);
  }, [body, title, date, passagesText, notebookId, end]); // eslint-disable-line react-hooks/exhaustive-deps

  // save straight away when the editor closes
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => () => void saveRef.current(), []);

  const change = <T,>(set: (v: T) => void) => (v: T) => {
    dirty.current = true;
    setStatus('unsaved');
    set(v);
  };

  /** "+ Verse text": the quoted verse goes where the cursor is */
  const insertAtCursor = (text: string) => {
    if (areaRef.current) areaRef.current.insert(text);
    else change(setBody)(body ? `${body}\n\n${text}` : text);
  };

  // ---- licensed wording: replace it with the reference or public-domain wording
  const replaceCopy = async (c: LicensedCopy, how: 'ref' | 'kjv' | 'web' | 'live') => {
    let text = c.label;
    if (how === 'live') {
      // on a line of its own, so it is read as a live verse
      const before = body.slice(0, c.start).replace(/[ \t]+$/, '');
      const after = body.slice(c.end).replace(/^[ \t]+/, '');
      text = `${before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : ''}${liveVerseText({ ref: c.label, code: liveCode(c) })}${after && !after.startsWith('\n\n') ? (after.startsWith('\n') ? '\n' : '\n\n') : ''}`;
    } else if (how !== 'ref') {
      try {
        text = `“${await publicDomainText(how, c.span)}” (${c.label}, ${how.toUpperCase()})`;
      } catch {
        setError('Couldn’t load that wording right now. Try “Use the reference”.');
        return;
      }
    }
    const next = body.slice(0, c.start) + text + body.slice(c.end);
    setCopies((cs) => cs.filter((x) => x !== c).map((x) => (x.start > c.start ? { ...x, start: x.start + text.length - (c.end - c.start), end: x.end + text.length - (c.end - c.start) } : x)));
    change(setBody)(next);
  };

  const remove = async () => {
    if (!id) return onDeleted?.();
    if (!confirm(kind === 'verse' ? 'Delete this note?' : 'Delete this page? This can’t be undone.')) return;
    try {
      dirty.current = false;
      await deleteNote(id);
      onDeleted?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t delete.');
    }
  };

  const resolveConflict = (keepMine: boolean) => {
    if (!conflict) return;
    setVersion(conflict.version);
    if (!keepMine) {
      setBody(conflict.body);
      setTitle(conflict.title ?? '');
      setDate(conflict.date ?? '');
      setNotebookId(conflict.notebookId);
      dirty.current = false;
      setStatus('saved');
    } else {
      dirty.current = true;
      setStatus('unsaved');
    }
    setConflict(null);
  };

  const verseCount = start ? versesInChapter(start.osis, start.chapter) : 0;
  const notebooks = notebooksOf(null, notes.notebooks);
  const passageSpans = parsePassages(passagesText);
  const statusText =
    status === 'saved' ? 'Saved' : status === 'saving' ? 'Saving…' : status === 'unsaved' ? 'Not saved yet' : status === 'error' ? 'Not saved' : '';

  return (
    <div className={`note-editor${editing ? ' is-editing' : ' is-viewing'}`}>
      {kind === 'page' && !editing && (
        <div className="note-page-view">
          <div className="note-view-head">
            <h2 className="note-page-title">{title.trim() || 'Untitled page'}</h2>
            <button type="button" className="btn note-edit-btn" onClick={() => setEditing(true)}>
              Edit
            </button>
          </div>
          {(date || passageSpans.length > 0) && (
            <p className="note-page-meta">
              {date && <span>{new Date(date + 'T12:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</span>}
              {passageSpans.map((s, i) => (
                <button key={i} type="button" className="note-ref chip-ref" onClick={() => onOpenRef(s)}>
                  {spanLabel(s)}
                </button>
              ))}
            </p>
          )}
        </div>
      )}
      {kind === 'page' && editing && (
        <div className="note-page-fields">
          <input
            className="note-title"
            value={title}
            onChange={(e) => change(setTitle)(e.target.value)}
            placeholder="Title (e.g. The Last Supper)"
            maxLength={200}
            aria-label="Title"
          />
          <div className="note-meta-row">
            <label className="note-meta">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => change(setDate)(e.target.value)} />
            </label>
            <label className="note-meta grow">
              <span>Passages</span>
              <input
                value={passagesText}
                onChange={(e) => change(setPassagesText)(e.target.value)}
                placeholder="e.g. Matt 26:17-30; Luke 22"
              />
            </label>
          </div>
          {passageSpans.length > 0 && (
            <div className="note-passages">
              {passageSpans.map((s, i) => (
                <button key={i} type="button" className="note-ref chip-ref" onClick={() => onOpenRef(s)}>
                  {spanLabel(s)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {kind === 'verse' && start && editing && (
        <div className="note-meta-row">
          <label className="note-meta">
            <span>Verses</span>
            <span className="note-range">
              {spanLabel(start)} to{' '}
              <select
                value={end ? spanFromOsis(end)?.verse ?? start.verse ?? '' : start.verse ?? ''}
                onChange={(e) => change(setEnd)(`${start.osis}.${start.chapter}.${e.target.value}`)}
                aria-label="Last verse"
              >
                {Array.from({ length: verseCount - (start.verse ?? 1) + 1 }, (_, i) => (start.verse ?? 1) + i).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </div>
      )}

      {(!compact || kind === 'verse') && editing && (
        <label className="note-meta">
          <span>{kind === 'verse' ? 'Notebook (optional)' : 'Notebook'}</span>
          <select
            value={newNotebook ? NEW_NOTEBOOK : notebookId ?? ''}
            onChange={(e) => {
              setNewNotebook(e.target.value === NEW_NOTEBOOK);
              if (e.target.value !== NEW_NOTEBOOK) change(setNotebookId)(e.target.value || null);
            }}
          >
            <option value="">{kind === 'verse' ? 'Not in a notebook' : 'Choose a notebook…'}</option>
            {notebooks.map((b) => [
              <option key={b.id} value={b.id}>
                {b.name}
              </option>,
              ...notebooksOf(b.id, notes.notebooks).map((f) => (
                <option key={f.id} value={f.id}>
                  {b.name} › {f.name}
                </option>
              )),
            ])}
            <option value={NEW_NOTEBOOK}>+ New notebook…</option>
          </select>
        </label>
      )}
      {(!compact || kind === 'verse') && editing && newNotebook && (
        <NewNotebook
          onDone={(nb) => {
            setNewNotebook(false);
            if (nb) change(setNotebookId)(nb);
          }}
        />
      )}

      {editing ? (
        <>
          {inserting && (
            <InsertVerse
              defaultRef={start ? spanLabel(end ? { ...start, toVerse: spanFromOsis(end)?.verse ?? start.verse } : start) : passageSpans[0] ? spanLabel(passageSpans[0]) : ''}
              onInsert={(t) => {
                insertAtCursor(t);
                setInserting(false);
              }}
            />
          )}
          <Suspense fallback={<div className={`note-text rt-area rt-loading${kind === 'verse' ? ' small' : ''}`} />}>
            <RichText
              ref={areaRef}
              value={body}
              onChange={change(setBody)}
              placeholder={kind === 'verse' ? 'Your thoughts on this passage…' : 'Your notes… Type a reference like John 3:16 to link it.'}
              ariaLabel="Note"
              small={kind === 'verse'}
              toolsEnd={
                <button type="button" className="note-insert-btn" onClick={() => setInserting(!inserting)} aria-expanded={inserting}>
                  + Verse text
                </button>
              }
            />
          </Suspense>
          <p className="note-own-words">
            Write in your own words. Wording from the ESV, NASB, CSB or NKJV can’t be saved in a note; “+ Verse text” shows a
            passage in any translation, loaded each time the note opens.
            {body.length > max * 0.8 && (
              <span className={`note-count${body.length > max ? ' over' : ''}`}>
                {' '}
                {body.length.toLocaleString()} / {max.toLocaleString()}
              </span>
            )}
          </p>
        </>
      ) : (
        <div className="note-view" onDoubleClick={() => setEditing(true)}>
          {body.trim() ? <NoteText text={body} onOpenRef={onOpenRef} /> : <p className="muted">Nothing written yet.</p>}
        </div>
      )}

      {copies.length > 0 && (
        <div className="note-blocked" role="alert">
          <strong>Not saved: this note has wording from a licensed translation.</strong> The publishers don’t allow it to be
          stored. Choose what to put in its place:
          {copies.map((c, i) => (
            <div key={i} className="note-copy">
              <p className="note-copy-text">
                “{body.slice(c.start, Math.min(c.end, c.start + 90))}
                {c.end - c.start > 90 ? '…' : ''}” ({c.translation}, {c.label})
              </p>
              <div className="note-copy-actions">
                <button type="button" className="btn" onClick={() => replaceCopy(c, 'ref')}>
                  Use the reference
                </button>
                {translationByCode(liveCode(c)) && (
                  <button type="button" className="btn" onClick={() => replaceCopy(c, 'live')}>
                    Show it live ({c.translation})
                  </button>
                )}
                <button type="button" className="btn" onClick={() => replaceCopy(c, 'kjv')}>
                  KJV wording
                </button>
                <button type="button" className="btn" onClick={() => replaceCopy(c, 'web')}>
                  WEB wording
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {conflict && (
        <div className="note-blocked" role="alert">
          <strong>This note was changed on another device.</strong>
          <div className="note-copy-actions">
            <button type="button" className="btn" onClick={() => resolveConflict(false)}>
              Use the newer copy
            </button>
            <button type="button" className="btn" onClick={() => resolveConflict(true)}>
              Keep mine
            </button>
          </div>
        </div>
      )}
      {error && <p className="acct-error">{error}</p>}

      {kind === 'verse' && !editing && (
        <div className="note-foot">
          <button type="button" className="btn note-edit-btn" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
      )}
      {editing && (
      <div className="note-foot">
        <button
          type="button"
          className="btn primary"
          onClick={async () => {
            if (await save()) setEditing(false);
          }}
        >
          Done
        </button>
        <span className="note-status muted small" aria-live="polite">
          {statusText}
        </span>
        {editing && (id || kind === 'page') && (
          <button type="button" className="acct-remove" onClick={remove}>
            Delete
          </button>
        )}
      </div>
      )}
    </div>
  );
}

/** the notebook menu's last choice (never a real notebook's id) */
const NEW_NOTEBOOK = '+new';

/** "+ New notebook…": name it here, and the note goes into it. A name you already use picks that notebook. */
function NewNotebook({ onDone }: { onDone: (id: string | null) => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = async () => {
    const n = name.trim();
    if (busy) return;
    if (!n) return setError('Please give it a name.');
    const same = notebooksOf(null).find((b) => b.name.toLowerCase() === n.toLowerCase());
    if (same) return onDone(same.id);
    setBusy(true);
    setError(null);
    try {
      onDone(await saveNotebook({ name: n, parentId: null }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t make the notebook.');
      setBusy(false);
    }
  };
  return (
    <div className="note-insert note-new-notebook">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void create();
          } else if (e.key === 'Escape') {
            e.stopPropagation(); // only this closes, not the notes
            onDone(null);
          }
        }}
        placeholder="Name of the new notebook"
        maxLength={80}
        aria-label="Name of the new notebook"
      />
      <button type="button" className="btn" onClick={create} disabled={busy}>
        {busy ? 'Creating…' : 'Create'}
      </button>
      <button type="button" className="link-button" onClick={() => onDone(null)}>
        Cancel
      </button>
      {error && <span className="acct-error small">{error}</span>}
    </div>
  );
}

/** the translation code a live verse uses for a licensed copy ("NASB 1995" → "NASB1995") */
const liveCode = (c: LicensedCopy) => c.translation.replace(/\s+/g, '');

/**
 * "+ Verse text": a live verse in any translation the app reads. Only "[[John 3:16-17 | ESV]]" goes into the
 * note; the wording is fetched each time the note is shown (LiveVerse.tsx), so licensed text is never saved.
 */
function InsertVerse({ defaultRef, onInsert }: { defaultRef: string; onInsert: (text: string) => void }) {
  const [reading] = usePersistentState('translation-v2', '');
  const options = noteTranslations();
  const [ref, setRef] = useState(defaultRef);
  const [code, setCode] = useState(() => {
    const t = reading ? findTranslation(reading) : null;
    return t && options.some((o) => o.id === t.id) ? t.code : options[0].code;
  });
  const [error, setError] = useState<string | null>(null);
  const go = () => {
    const span = verseSpan(ref);
    if (!span) return setError('Type a reference such as John 3:16 or Psalm 23.');
    if (spanSize(span) > LIVE_VERSE_MAX) return setError(`Please choose a shorter passage (up to ${LIVE_VERSE_MAX} verses).`);
    setError(null);
    // on lines of their own, so the note reads it as a live verse wherever the cursor was
    onInsert(liveVerseText({ ref: spanLabel(span), code: code.toUpperCase() }));
  };
  const licensed = options.filter(isLicensed);
  const open = options.filter((t) => !isLicensed(t));
  return (
    <div className="note-insert">
      <input
        value={ref}
        onChange={(e) => setRef(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), go())}
        placeholder="e.g. John 3:16-17"
        aria-label="Reference"
      />
      <select value={code} onChange={(e) => setCode(e.target.value)} aria-label="Translation">
        {licensed.length > 0 && (
          <optgroup label="Copyrighted">
            {licensed.map((t) => (
              <option key={t.id} value={t.code}>
                {(t.label ?? t.code).toUpperCase()} · {t.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Public domain">
          {open.map((t) => (
            <option key={t.id} value={t.code}>
              {t.code.toUpperCase()} · {t.name}
            </option>
          ))}
        </optgroup>
      </select>
      <button type="button" className="btn" onClick={go}>
        Insert
      </button>
      {error && <span className="acct-error small">{error}</span>}
    </div>
  );
}
